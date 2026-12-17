import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as crypto from "node:crypto";
import * as jose from "jose";
import ts from "typescript";

// Folosim JWT reale cu o cheie efemeră. Niciun modul MongoDB nu este încărcat.
function setup() {
  const audit = [];
  let token;
  let now = Date.now();
  const accounts = [
    { id: "A", name: "Admin", role: "admin", sessionVersion: "v1" },
    { id: "B", name: "Test", role: "user", sessionVersion: "v1" },
  ];
  const rows = new Map();
  const modules = {
    "@/features/permissions/server/permissionPackages": {
      getUserEffectivePermissions: async () => [],
    },
    "node:crypto": crypto,
    jose,
    "server-only": {},
    "@/features/audit/server/audit": {
      audit: async (...args) => audit.push(args),
    },
    "next/server": {
      NextResponse: class extends Response {
        static json(data, options) {
          return Object.assign(Response.json(data, options), {
            cookies: { set() {} },
          });
        }
      },
    },
    "next/headers": {
      cookies: async () => ({ get: () => ({ value: token }) }),
    },
    "@/infrastructure/database/mongo": { default: async () => {} },
    "@/features/users/server/repositories/usersRepo": {
      getSessionAccounts: async (ids) =>
        accounts.filter((a) => ids.includes(a.id) && a.active !== false),
    },
  };
  const secret = crypto.randomUUID();
  function load(path) {
    const source = readFileSync(
      new URL("../../src/" + path + ".ts", import.meta.url),
      "utf8",
    );
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const exports = {};
    runInNewContext(outputText, {
      exports,
      Response,
      URL,
      TextEncoder,
      process: { env: { JWT_SECRET: secret } },
      require(name) {
        assert.ok(Object.hasOwn(modules, name), name);
        return modules[name];
      },
      Date: class extends Date {
        static now() {
          return now;
        }
      },
    });
    modules["@/" + path] = exports;
    return exports;
  }

  const root = "features/auth/";
  modules["../../constants/session.constants"] = load(
    root + "constants/session.constants",
  );
  const auth = load("infrastructure/auth/auth");

  // Simulăm numai operațiile utilizate de repository, fără conexiuni externe.
  modules["../models/session.model"] = {
    Sessions: {
      find: ({ _id }) => ({
        lean: async () =>
          [...rows.values()].filter((r) => !_id || r._id === _id),
      }),
      deleteOne: ({ _id }) => ({ deletedCount: Number(rows.delete(_id)) }),
      updateOne({ _id, active }, change) {
        const row = rows.get(_id) ?? { _id, active: [] };
        const before = row.active.length;
        if (Array.isArray(change)) {
          const [concat, count] = change[0].$set.active.$slice;
          const [entry] = concat.$concatArrays[1].$literal;
          row.active = [...row.active, entry].slice(count);
        } else if (change.$set) {
          // Simulăm reînnoirea unei sesiuni existente.
          const filter = active.$elemMatch;

          // Identificăm sesiunea care îndeplinește toate
          // condițiile de validitate din repository.
          const item = row.active.find(
            (entry) =>
              entry.sid === filter.sid &&
              entry.version === filter.version &&
              entry.expiresAt > filter.expiresAt.$gt &&
              entry.lastActivityAt > filter.lastActivityAt.$gt,
          );

          // O sesiune inexistentă, expirată sau revocată
          // nu poate fi reînnoită.
          if (!item) {
            return {
              matchedCount: 0,
              modifiedCount: 0,
            };
          }

          // Actualizăm identificatorul și versiunea sesiunii.
          item.sid = change.$set["active.$.sid"];
          item.version = change.$set["active.$.version"];
          item.lastActivityAt = change.$set["active.$.lastActivityAt"];

          rows.set(_id, row);

          return {
            matchedCount: 1,
            modifiedCount: 1,
          };
        } else if (change.$pull) {
          const sid = change.$pull.active.sid;
          row.active = row.active.filter((e) =>
            typeof sid === "string" ? e.sid !== sid : e.sid === sid.$ne,
          );
        } else {
          const item = row.active.find((e) => e.sid === active.$elemMatch.sid);
          if (!item) return { matchedCount: 0 };
          item.lastActivityAt = change.$max["active.$.lastActivityAt"];
        }
        rows.set(_id, row);
        return {
          matchedCount: 1,
          modifiedCount: Number(before !== row.active.length),
        };
      },
    },
  };
  modules["../repositories/session.repository"] = modules[
    "./repositories/session.repository"
  ] = load(root + "server/repositories/session.repository");
  const service = (modules["./services/session.service"] = load(
    root + "server/services/session.service",
  ));
  const session = load(root + "server/session");
  const api = load("app/api/sessions/route");
  const status = load("app/api/sessions/status/route");
  return {
    audit,
    logout: load("app/api/logout/route").POST,
    api,
    status,
    accounts,
    current: session.currentSession,
    advance(minutes) {
      now += minutes * 60000;
    },
    use(value) {
      token = value;
    },
    async login(id) {
      const { sid } = await service.openSession(id, "v1", "Firefox");
      token = await auth.signToken({ id, sid });
      return { token, sid };
    },

    // Expunem serviciul real de reînnoire pentru teste.
    renew: service.renewSessionAfterPasswordChange,

    // Generăm un token pentru sesiunea reînnoită.
    async renewToken(id, sid, expiresAt) {
      token = await auth.signToken({
        id,
        sid,
        expiresAt,
      });

      return token;
    },

    revoke: (userId, action, sid) =>
      api.DELETE({ json: async () => ({ userId, action, sid }) }),
  };
}

test("A patra autentificare elimină prima sesiune și păstrează ultimele trei", async () => {
  const s = setup();
  const tokens = [];
  for (let i = 0; i < 4; i++) tokens.push(await s.login("A"));
  s.use(tokens[0].token);
  assert.equal(await s.current(), null);
  s.use(tokens[3].token);
  const rows = await (
    await s.api.GET({ url: "https://example.test/api/sessions" })
  ).json();
  assert.equal(rows.length, 3);
  assert.equal(rows.filter((x) => x.current).length, 1);
  assert.ok(rows.every((x) => !("version" in x)));
});

test("Doar administratorul poate vedea sau revoca sesiuni", async () => {
  const s = setup();
  const admin = await s.login("A");
  const previous = await s.login("B");
  const other = await s.login("B");
  assert.equal((await s.api.GET()).status, 403);
  assert.equal((await s.revoke("B", "one", previous.sid)).status, 403);
  assert.equal((await s.revoke("B", "others")).status, 403);
  assert.equal((await s.revoke("A", "one", admin.sid)).status, 403);
  assert.equal(
    (await s.api.GET({ url: "https://example.test/api/sessions?scope=all" }))
      .status,
    403,
  );
  s.use(admin.token);
  assert.equal((await s.revoke("B", "one", other.sid)).status, 204);
  await s.revoke("B", "one", other.sid);
  assert.equal(s.audit.length, 1);
  assert.equal(s.audit[0][0], "revoke");
  assert.equal(s.audit[0][1], "A");
  assert.equal(s.audit[0][2].user, "B");
  assert.ok(!JSON.stringify(s.audit).includes(other.sid));
  s.use(other.token);
  assert.equal((await s.status.GET()).status, 401);
});

test("Deconectarea celorlalte sesiuni o păstrează pe cea curentă", async () => {
  const s = setup();
  const first = await s.login("A");
  await s.login("A");
  assert.equal((await s.revoke("A", "others")).status, 204);
  assert.ok(await s.current());
  s.use(first.token);
  assert.equal(await s.current(), null);
});

test("Verificarea pasivă nu prelungește sesiunea, activitatea o prelungește", async () => {
  const s = setup();
  await s.login("B");
  s.advance(59);
  assert.equal((await s.status.GET()).status, 200);
  s.advance(1);
  assert.equal((await s.status.POST()).status, 401);
  await s.login("B");
  s.advance(59);
  assert.equal((await s.status.POST()).status, 200);
  s.advance(2);
  assert.ok(await s.current());
  s.accounts[1].sessionVersion = "v2";
  assert.equal(await s.current(), null);
});

test("Activitatea nu depășește cele 12 ore", async () => {
  const s = setup();
  await s.login("B");
  for (let i = 1; i < 24; i++) {
    s.advance(30);
    assert.equal((await s.status.POST()).status, 200);
  }
  s.advance(30);
  assert.equal((await s.status.GET()).status, 401);
});

test("Logout invalidează tokenul, iar administratorul poate închide toate sesiunile altui cont", async () => {
  const s = setup();
  const admin = await s.login("A");
  await s.login("B");
  await s.logout();
  assert.equal(await s.current(), null);
  const old = await s.login("B");
  const recent = await s.login("B");
  s.use(admin.token);
  assert.equal((await s.revoke("B", "all")).status, 204);
  for (const login of [old, recent]) {
    s.use(login.token);
    assert.equal(await s.current(), null);
  }
});

test("Administratorul nu modifică sesiunile unui cont dezactivat", async () => {
  const s = setup();
  await s.login("A");
  s.accounts[1].active = false;
  assert.equal((await s.revoke("B", "all")).status, 409);
});

test("Schimbarea parolei reînnoiește sesiunea curentă", async () => {
  const s = setup();

  const original = await s.login("A");
  const session = await s.current();

  assert.ok(session);

  // Simulăm versiunea generată la salvarea parolei.
  s.accounts[0].sessionVersion = "v2";

  const newSid = await s.renew("A", session.item, "v2");

  assert.ok(newSid);
  assert.notEqual(newSid, original.sid);

  await s.renewToken("A", newSid, session.item.expiresAt);

  const renewed = await s.current();

  assert.ok(renewed);
  assert.equal(renewed.item.sid, newSid);
  assert.equal(renewed.item.version, "v2");
});

test("Tokenul anterior devine invalid după schimbarea parolei", async () => {
  const s = setup();

  const original = await s.login("A");
  const session = await s.current();

  assert.ok(session);

  s.accounts[0].sessionVersion = "v2";

  const newSid = await s.renew("A", session.item, "v2");

  assert.ok(newSid);

  // Încercăm reutilizarea tokenului anterior.
  s.use(original.token);

  assert.equal(await s.current(), null);
});

test("Schimbarea parolei invalidează celelalte sesiuni", async () => {
  const s = setup();

  const laptop = await s.login("A");
  const phone = await s.login("A");

  await s.login("A");

  const session = await s.current();

  assert.ok(session);

  s.accounts[0].sessionVersion = "v2";

  const newSid = await s.renew("A", session.item, "v2");

  assert.ok(newSid);

  // Verificăm celelalte dispozitive.
  s.use(laptop.token);
  assert.equal(await s.current(), null);

  s.use(phone.token);
  assert.equal(await s.current(), null);

  // Dispozitivul curent rămâne autentificat.
  await s.renewToken("A", newSid, session.item.expiresAt);

  assert.ok(await s.current());
});

test("Reînnoirea sesiunii nu prelungește expirarea inițială", async () => {
  const s = setup();

  await s.login("A");

  const session = await s.current();

  assert.ok(session);

  const originalExpiration = session.item.expiresAt;
  const originalCreation = session.item.createdAt;

  // Simulăm trecerea a cinci minute.
  s.advance(5);

  s.accounts[0].sessionVersion = "v2";

  const newSid = await s.renew("A", session.item, "v2");

  assert.ok(newSid);

  await s.renewToken("A", newSid, originalExpiration);

  const renewed = await s.current();

  assert.ok(renewed);
  assert.equal(renewed.item.expiresAt, originalExpiration);
  assert.equal(renewed.item.createdAt, originalCreation);
});

test("O sesiune revocată nu poate fi reînnoită", async () => {
  const s = setup();

  await s.login("A");

  const session = await s.current();

  assert.ok(session);

  // Simulăm deconectarea înainte de reînnoire.
  await s.logout();

  s.accounts[0].sessionVersion = "v2";

  const newSid = await s.renew("A", session.item, "v2");

  assert.equal(newSid, null);
});
