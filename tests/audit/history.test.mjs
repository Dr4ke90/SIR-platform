import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Înlocuim modelul cu un obiect local. Nicio conexiune la MongoDB.
function setup(role = "admin") {
  const calls = [];
  const Audit = {
    create: async (row) => calls.push(row),
    find(filter) {
      calls.push(filter);
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        skip(value) {
          calls.push(value);
          return this;
        },
        limit(value) {
          calls.push(value);
          return this;
        },
        lean: async () =>
          Array.from({ length: 26 }, (_, _id) => ({
            _id,
            at: new Date(0),
            action: "login",
            changes: [],
            token: "secret",
            roleId: "package-test",
          })),
      };
    },
  };
  const modules = {
    "server-only": {},
    "../models/audit.model": { Audit },
    "@/features/auth/server/session": {
      requireSession: async (required) =>
        role === required
          ? { id: "A" }
          : new Response(null, { status: role ? 403 : 401 }),
    },
  };
  function load(path) {
    const source = readFileSync("src/" + path + ".ts", "utf8");
    const exports = {};
    runInNewContext(
      ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
      {
        exports,
        URL,
        Response,
        require(name) {
          assert.ok(Object.hasOwn(modules, name), name);
          return modules[name];
        },
      },
    );
    return exports;
  }
  modules["../events"] = load("features/audit/events");
  modules["./repositories/audit.repository"] = load(
    "features/audit/server/repositories/audit.repository",
  );
  const service = (modules["@/features/audit/server/audit"] = load(
    "features/audit/server/audit",
  ));
  const api = load("app/api/audit/route");
  return {
    calls,
    audit: service.audit,
    get: (query) => api.GET({ url: "https://example.test/api/audit?" + query }),
  };
}

test("Accesul neautorizat este respins înaintea citirii", async () => {
  for (const [role, status] of [
    [null, 401],
    ["user", 403],
  ]) {
    const s = setup(role);
    assert.equal((await s.get("")).status, status);
    assert.equal(s.calls.length, 0);
  }
});

test("Filtrele invalide nu ajung la model", async () => {
  const s = setup();
  for (const query of [
    "page=0",
    "from=invalid",
    "from=2026-03-01&until=2026-02-01",
    "module=auth&action=reset",
    "module=constructor",
    "action=unknown",
  ]) {
    assert.equal((await s.get(query)).status, 400);
  }
  assert.equal(s.calls.length, 0);
});

test("Filtrare după autor sau cont vizat, interval și acțiune, cu paginare", async () => {
  const s = setup();
  const response = await s.get(
    "user=B&module=auth&action=login&page=2&from=2026-01-01&until=2026-02-01",
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.rows.length, 25);
  assert.equal(body.more, true);
  assert.ok(!JSON.stringify(body).includes("secret"));
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls)), [
    {
      $or: [{ actor: "B" }, { user: "B" }],
      action: { $in: ["login"] },
      at: { $gte: "2026-01-01T00:00:00.000Z", $lt: "2026-02-01T00:00:00.000Z" },
    },
    25,
    26,
  ]);
});

test("Câmpurile suplimentare nu se copiază în jurnal", async () => {
  const s = setup();
  await s.audit("reset", "A", { user: "B", password: "secret", sid: "secret" });
  assert.equal(s.calls[0].actor, "A");
  assert.equal(s.calls[0].user, "B");
  assert.ok(!JSON.stringify(s.calls).includes("secret"));
});

// Verificăm compatibilitatea cu structura MongoDB existentă.
test("Auditul salvează packageId în câmpul persistent roleId", async () => {
  const s = setup();

  await s.audit("roleCreated", "A", {
    packageId: "package-test",
    changes: ["Creare pachet de permisiuni"],
  });

  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].roleId, "package-test");
  assert.equal(s.calls[0].action, "roleCreated");
  assert.equal("packageId" in s.calls[0], false);
});

// Verificăm conversia câmpului persistent roleId în packageId.
test("API-ul de audit transformă roleId în packageId", async () => {
  const s = setup();

  const response = await s.get("");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.rows[0].packageId, "package-test");
  assert.equal("roleId" in body.rows[0], false);
});
