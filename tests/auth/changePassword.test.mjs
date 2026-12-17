import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as crypto from "node:crypto";
import * as net from "node:net";
import ts from "typescript";

// Date sintetice utilizate exclusiv în teste.
const currentPassword = "TestActual123!";
const newPassword = "TestNou456!";

const validBody = {
  currentPassword,
  newPassword,
};

// Construim un mediu izolat de testare,
// fără conexiuni la MongoDB.
function setup() {
  let now = Date.now();

  // Colectăm operațiile pentru verificările ulterioare.
  const auditEvents = [];
  const cookies = [];
  const attempts = new Map();

  // Controlăm comportamentul dependențelor simulate.
  const state = {
    authenticated: true,
    active: true,
    renewalFails: false,
    saveFails: false,
    tokenFails: false,
    saveCount: 0,
    renewalCount: 0,
  };

  // Simulăm documentul Mongoose al utilizatorului.
  const account = {
    id: "U1",
    password: "hash-test",
    sessionVersion: "v1",
    mustChangePassword: false,

    async save() {
      if (state.saveFails) {
        const error = new Error("Modificare concurentă");
        error.name = "VersionError";
        throw error;
      }

      state.saveCount++;

      // Simulăm comportamentul middleware-ului pre-save.
      this.sessionVersion = "v2";
      this.password = "hash-nou";
    },
  };

  // Simulăm sesiunea utilizatorului autentificat.
  const session = {
    user: {
      id: "U1",
      role: "user",
    },
    item: {
      sid: "sid-initial",
      version: "v1",
      device: "Browser test",
      createdAt: now,
      lastActivityAt: now,
      expiresAt: now + 60 * 60 * 1000,
    },
  };

  // Definim exclusiv dependențele permise în teste.
  const modules = {
    "server-only": {},

    "node:crypto": crypto,
    "node:net": net,

    // Simulăm verificarea parolelor.
    bcrypt: {
      default: {
        compare: async (value, hash) =>
          hash === "hash-test" && value === currentPassword,
      },
    },

    // Simulăm citirea utilizatorului activ.
    "@/features/users/server/repositories/usersRepo": {
      getUserCredentialsById: async (id) =>
        state.active && id === account.id ? account : null,
    },

    // Simulăm jurnalul de audit.
    "@/features/audit/server/audit": {
      audit: async (...args) => {
        auditEvents.push(args);
      },
    },

    // Simulăm reînnoirea sesiunii curente.
    "./session.service": {
      renewSessionAfterPasswordChange: async () => {
        state.renewalCount++;

        if (state.renewalFails) {
          return null;
        }

        return "sid-nou";
      },
    },

    // Simulăm verificarea sesiunii curente.
    "@/features/auth/server/session": {
      currentSession: async () => (state.authenticated ? session : null),
    },

    // Simulăm stocarea contoarelor de încercări.
    "../repositories/loginAttempt.repository": {
      async changeAttempt(key, change) {
        const attempt = attempts.get(key) ?? {
          _id: key,
          revision: "",
          failures: 0,
          blockedUntil: 0,
          ipFailures: [],
          pending: [],
          expiresAt: new Date(0),
        };

        const result = change(attempt, now);

        if (attempt.expiresAt.getTime() <= now) {
          attempts.delete(key);
        } else {
          attempts.set(key, attempt);
        }

        return result;
      },
    },

    // Simulăm generarea JWT-ului și configurarea cookie-ului.
    "@/infrastructure/auth/auth": {
      sessionCookie: {
        name: "session",
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: 43200,
      },

      signToken: async () => {
        if (state.tokenFails) {
          throw new Error("Eroare JWT simulată");
        }

        return "jwt-test";
      },
    },

    // Simulăm răspunsurile Next.js și scrierea cookie-urilor.
    "next/server": {
      NextResponse: class extends Response {
        static json(data, options) {
          return Object.assign(Response.json(data, options), {
            cookies: {
              set(cookie) {
                cookies.push(cookie);
              },
            },
          });
        }
      },
    },
  };

  // Încărcăm codul TypeScript real într-un context izolat.
  function load(path) {
    const file = new URL("../../src/" + path + ".ts", import.meta.url);

    const source = readFileSync(file, "utf8");

    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });

    const exports = {};

    runInNewContext(outputText, {
      exports,
      Error,
      Response,
      URL,
      TextEncoder,

      // Folosim o cheie temporară generată în memorie.
      process: {
        env: {
          JWT_SECRET: crypto.randomUUID(),
        },
      },

      // Permitem simularea trecerii timpului.
      Date: class extends Date {
        static now() {
          return now;
        }
      },

      // Blocăm încărcarea dependențelor nedeclarate.
      require(name) {
        assert.ok(Object.hasOwn(modules, name), name);

        return modules[name];
      },
    });

    modules["@/" + path] = exports;

    return exports;
  }

  // Încărcăm configurația politicii de parole.
  modules["../constants/password.constants"] = load(
    "features/auth/constants/password.constants",
  );

  // Înregistrăm validatorul pentru importul relativ din serviciu.
  modules["../../utils/passwordPolicy"] = load(
    "features/auth/utils/passwordPolicy",
  );

  // Încărcăm limitele reale de autentificare.
  modules["../../constants/auth.constants"] = load(
    "features/auth/constants/auth.constants",
  );

  // Încărcăm mecanismul real de limitare.
  modules["./loginAttempt.service"] = load(
    "features/auth/server/services/loginAttempt.service",
  );

  // Încărcăm serviciul real de schimbare a parolei.
  const service = load("features/auth/server/services/changePassword.service");

  // Încărcăm endpoint-ul real.
  const api = load("app/api/auth/change-password/route");

  // Expunem resursele necesare testelor.
  return {
    state,
    account,
    session,
    auditEvents,
    cookies,
    attempts,

    // Apelăm direct serviciul.
    change: (body = validBody) =>
      service.changePassword(session.user.id, session.item, body),

    // Simulăm o cerere HTTP către endpoint.
    request: (body = validBody, contentType = "application/json") =>
      api.PATCH(
        new Request("https://example.test/api/auth/change-password", {
          method: "PATCH",
          headers: {
            "Content-Type": contentType,
          },
          body: JSON.stringify(body),
        }),
      ),

    // Avansăm timpul simulat în secunde.
    advance(seconds) {
      now += seconds * 1000;
    },
  };
}

// Verificăm funcționarea serviciului în condiții normale.
test("Utilizatorul își poate schimba parola proprie", async () => {
  const s = setup();

  const result = await s.change();

  assert.equal(result.userId, "U1");
  assert.equal(result.newSid, "sid-nou");
  assert.equal(result.requiresReauthentication, false);

  assert.equal(s.state.saveCount, 1);
  assert.equal(s.state.renewalCount, 1);
  assert.equal(s.account.sessionVersion, "v2");

  assert.equal(s.auditEvents.length, 1);
  assert.equal(s.auditEvents[0][0], "ownPasswordChanged");
});


test("Parola actuală incorectă este respinsă", async () => {
  const s = setup();

  await assert.rejects(
    s.change({
      ...validBody,
      currentPassword: "ParolaGresita123!",
    }),
    (error) => error.status === 400,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.state.renewalCount, 0);
  assert.equal(s.auditEvents.length, 0);
});

test("Parola nouă trebuie să conțină minimum 8 caractere", async () => {
  const s = setup();

  await assert.rejects(
    s.change({
      ...validBody,
      newPassword: "Ab12345",
    }),
    (error) => error.status === 400,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.attempts.size, 0);
});


test("O parolă de exact 8 caractere este acceptată", async () => {
  const s = setup();

  const result = await s.change({
    ...validBody,
    newPassword: "Ab12345!",
  });

  assert.equal(s.state.saveCount, 1);
  assert.equal(result.requiresReauthentication, false);
});


test("Parolele care depășesc 72 de octeți sunt respinse", async () => {
  const s = setup();

  // Caracterul ș ocupă doi octeți în UTF-8.
  await assert.rejects(
    s.change({
      ...validBody,
      newPassword: "ș".repeat(37),
    }),
    (error) => error.status === 400,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.attempts.size, 0);
});


test("Parola actuală nu poate fi reutilizată", async () => {
  const s = setup();

  await assert.rejects(
    s.change({
      currentPassword,
      newPassword: currentPassword,
    }),
    (error) => error.status === 400,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.attempts.size, 0);
});


test("Un cont inactiv nu își poate schimba parola", async () => {
  const s = setup();

  s.state.active = false;

  await assert.rejects(
    s.change(),
    (error) => error.status === 401,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.state.renewalCount, 0);
});


test("O sesiune cu versiune invalidă nu permite schimbarea parolei", async () => {
  const s = setup();

  // Simulăm invalidarea sesiunii de către administrator.
  s.account.sessionVersion = "v2";

  await assert.rejects(
    s.change(),
    (error) => error.status === 401,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.state.renewalCount, 0);
});


test("Modificările concurente sunt tratate cu status 409", async () => {
  const s = setup();

  s.state.saveFails = true;

  await assert.rejects(
    s.change(),
    (error) => error.status === 409,
  );

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.state.renewalCount, 0);
  assert.equal(s.auditEvents.length, 0);
});


test("Trei parole actuale incorecte determină blocarea temporară", async () => {
  const s = setup();

  const invalidBody = {
    ...validBody,
    currentPassword: "ParolaGresita123!",
  };

  // Primele două încercări sunt respinse.
  for (let i = 0; i < 2; i++) {
    await assert.rejects(
      s.change(invalidBody),
      (error) => error.status === 400,
    );
  }

  // A treia încercare declanșează blocarea.
  await assert.rejects(
    s.change(invalidBody),
    (error) =>
      error.status === 429 &&
      error.retryAfter === 60,
  );

  // Inclusiv parola corectă este blocată temporar.
  await assert.rejects(
    s.change(),
    (error) => error.status === 429,
  );

  assert.equal(s.state.saveCount, 0);

  // Simulăm expirarea blocării.
  s.advance(60);

  const result = await s.change();

  assert.equal(result.requiresReauthentication, false);
  assert.equal(s.state.saveCount, 1);
  assert.equal(s.attempts.size, 0);
});


test("Parola rămâne schimbată dacă reînnoirea sesiunii eșuează", async () => {
  const s = setup();

  s.state.renewalFails = true;

  const result = await s.change();

  assert.equal(s.state.saveCount, 1);
  assert.equal(s.state.renewalCount, 1);
  assert.equal(result.newSid, null);
  assert.equal(result.requiresReauthentication, true);

  // Operația trebuie înregistrată în audit.
  assert.equal(s.auditEvents.length, 1);
  assert.equal(s.auditEvents[0][0], "ownPasswordChanged");
});


test("Jurnalul de audit nu conține informații confidențiale", async () => {
  const s = setup();

  await s.change();

  const audit = JSON.stringify(s.auditEvents);

  assert.equal(s.auditEvents.length, 1);

  assert.ok(!audit.includes(currentPassword));
  assert.ok(!audit.includes(newPassword));
  assert.ok(!audit.includes("hash-test"));
  assert.ok(!audit.includes("hash-nou"));
  assert.ok(!audit.includes("sid-initial"));
  assert.ok(!audit.includes("sid-nou"));
  assert.ok(!audit.includes("sessionVersion"));
});

test("API-ul permite schimbarea parolei utilizatorului autentificat", async () => {
  const s = setup();

  const response = await s.request();
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.requiresReauthentication, false);

  assert.equal(s.state.saveCount, 1);
  assert.equal(s.state.renewalCount, 1);
  assert.equal(s.auditEvents.length, 1);
});


test("API-ul respinge utilizatorii neautentificați", async () => {
  const s = setup();

  s.state.authenticated = false;

  const response = await s.request();
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.success, false);

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.state.renewalCount, 0);
  assert.equal(s.cookies.length, 0);
});


test("API-ul acceptă exclusiv cereri JSON", async () => {
  const s = setup();

  const response = await s.request(validBody, "text/plain");
  const body = await response.json();

  assert.equal(response.status, 415);
  assert.equal(body.success, false);
  assert.equal(s.state.saveCount, 0);
});


test("API-ul respinge cererile cu date incomplete", async () => {
  const s = setup();

  const invalidBodies = [
    {},
    null,
    { currentPassword },
    { newPassword },
    { currentPassword: "", newPassword },
    { currentPassword, newPassword: "" },
    { currentPassword: 123, newPassword },
    { currentPassword, newPassword: true },
  ];

  for (const payload of invalidBodies) {
    const response = await s.request(payload);
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
  }

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.attempts.size, 0);
});


test("Identitatea utilizatorului este preluată exclusiv din sesiune", async () => {
  const s = setup();

  // Simulăm trimiterea unui identificator diferit în request.
  const response = await s.request({
    ...validBody,
    userId: "U9999",
    role: "admin",
  });

  assert.equal(response.status, 200);
  assert.equal(s.state.saveCount, 1);

  // Verificăm identitatea autorului și a contului vizat.
  assert.equal(s.auditEvents[0][1], "U1");
  assert.equal(s.auditEvents[0][2].user, "U1");
});


test("API-ul returnează 429 și durata blocării temporare", async () => {
  const s = setup();

  const invalidBody = {
    ...validBody,
    currentPassword: "ParolaGresita123!",
  };

  await s.request(invalidBody);
  await s.request(invalidBody);

  const response = await s.request(invalidBody);
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.equal(body.success, false);
  assert.equal(body.retryAfter, 60);

  assert.equal(response.headers.get("Retry-After"), "60");

  assert.equal(s.state.saveCount, 0);
  assert.equal(s.cookies.length, 0);
});


test("API-ul actualizează cookie-ul după schimbarea parolei", async () => {
  const s = setup();

  const response = await s.request();

  assert.equal(response.status, 200);
  assert.equal(s.cookies.length, 1);

  const cookie = s.cookies[0];

  assert.equal(cookie.name, "session");
  assert.equal(cookie.value, "jwt-test");
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.secure, true);
  assert.equal(cookie.sameSite, "lax");
  assert.equal(cookie.path, "/");
});


test("Cookie-ul reînnoit păstrează timpul rămas al sesiunii", async () => {
  const s = setup();

  // Sesiunea simulată are inițial o durată de 60 de minute.
  // Simulăm trecerea a 15 minute.
  s.advance(15 * 60);

  const response = await s.request();

  assert.equal(response.status, 200);

  const cookie = s.cookies[0];

  // Durata rămasă trebuie să fie de 45 de minute.
  assert.equal(cookie.maxAge, 45 * 60);
});


test("API-ul solicită reautentificarea dacă sesiunea nu poate fi reînnoită", async () => {
  const s = setup();

  s.state.renewalFails = true;

  const response = await s.request();
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.requiresReauthentication, true);

  // Cookie-ul anterior trebuie eliminat.
  assert.equal(s.cookies.length, 1);
  assert.equal(s.cookies[0].value, "");
  assert.equal(s.cookies[0].maxAge, 0);

  assert.equal(s.state.saveCount, 1);
});


test("API-ul solicită reautentificarea dacă generarea JWT eșuează", async () => {
  const s = setup();

  s.state.tokenFails = true;

  const response = await s.request();
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.requiresReauthentication, true);

  assert.equal(s.state.saveCount, 1);
  assert.equal(s.cookies[0].maxAge, 0);
});


test("Răspunsul API nu expune informații confidențiale", async () => {
  const s = setup();

  const response = await s.request();
  const body = await response.json();

  // Verificăm exact proprietățile permise în răspuns.
  assert.deepEqual(Object.keys(body).sort(), [
    "message",
    "requiresReauthentication",
    "success",
  ]);

  const serialized = JSON.stringify(body);

  assert.ok(!serialized.includes(currentPassword));
  assert.ok(!serialized.includes(newPassword));
  assert.ok(!serialized.includes("hash-test"));
  assert.ok(!serialized.includes("hash-nou"));
  assert.ok(!serialized.includes("jwt-test"));
  assert.ok(!serialized.includes("sid-nou"));
  assert.ok(!serialized.includes("sessionVersion"));
});


test("Răspunsurile API nu sunt stocate în cache", async () => {
  const s = setup();

  const response = await s.request();

  assert.equal(
    response.headers.get("Cache-Control"),
    "no-store",
  );
});