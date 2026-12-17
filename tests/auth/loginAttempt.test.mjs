import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Încărcăm numai modulele enumerate explicit. Modelul MongoDB este înlocuit în memorie.
function setup(withIp = false) {
  let now = 1_800_000_000_000;
  const rows = new Map();
  const env = {
    JWT_SECRET: "test",
    LOGIN_TRUSTED_IP_HEADER: withIp ? "x-real-ip" : "",
  };
  const modules = {
    "node:crypto": require("node:crypto"),
    "node:net": require("node:net"),
    "server-only": {},
    "../models/loginAttempt.model": {
      LoginAttemptModel: {
        findById: (id) => ({ lean: async () => structuredClone(rows.get(id)) }),
        async create(row) {
          if (rows.has(row._id))
            throw Object.assign(new Error(), { code: 11000 });
          rows.set(row._id, structuredClone(row));
        },
        async replaceOne(filter, row) {
          const match = rows.get(filter._id)?.revision === filter.revision;
          if (match) rows.set(filter._id, structuredClone(row));
          return { matchedCount: Number(match) };
        },
        async deleteOne(filter) {
          const match = rows.get(filter._id)?.revision === filter.revision;
          if (match) rows.delete(filter._id);
          return { deletedCount: Number(match) };
        },
      },
    },
  };

  function load(path) {
    const file = new URL(
      "../../src/features/auth/" + path + ".ts",
      import.meta.url,
    );
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    const exports = {};
    runInNewContext(outputText, {
      exports,
      Error,
      URL,
      process: { env },
      require: (name) => {
        assert.ok(Object.hasOwn(modules, name));
        return modules[name];
      },
      Date: class extends Date {
        static now() {
          return now;
        }
      },
    });
    return exports;
  }

  modules["../../constants/auth.constants"] = load("constants/auth.constants");
  modules["../repositories/loginAttempt.repository"] = load(
    "server/repositories/loginAttempt.repository",
  );
  const { limitedLogin, limitedPasswordChange } = load(
    "server/services/loginAttempt.service",
  );
  const headers = new Headers({ "x-real-ip": "192.0.2.1" });
  return {
    // Simulăm o încercare de autentificare.
    attempt: (name = "test", verify = async () => null) =>
      limitedLogin(name, headers, verify),

    // Simulăm o încercare de schimbare a parolei.
    changePasswordAttempt: (userId = "test", verify = async () => null) =>
      limitedPasswordChange(userId, verify),

    // Avansăm timpul simulat fără a aștepta efectiv.
    advance: (seconds) => {
      now += seconds * 1000;
    },
  };
}

test("Blocarea crește progresiv, fără prelungire la reîncercare", async () => {
  const { attempt, advance } = setup();
  for (const delay of [0, 0, 60, 300, 900, 1800, 1800]) {
    assert.equal((await attempt()).retryAfter, delay);
    if (!delay) continue;
    advance(delay - 1);
    assert.equal((await attempt("test", assert.fail)).retryAfter, 1);
    advance(1);
  }
});

test("Succesul și 24 de ore fără eșecuri resetează contorul", async () => {
  const { attempt, advance } = setup();
  await attempt();
  await attempt();
  assert.ok((await attempt("test", async () => true)).user);
  assert.equal((await attempt()).retryAfter, 0);
  await attempt();
  advance(86400);
  assert.equal((await attempt()).retryAfter, 0);
});

test("IP-ul cumulează eșecurile mai multor conturi într-o fereastră mobilă", async () => {
  const { attempt, advance } = setup(true);
  await attempt("primul");
  advance(10);
  for (let i = 0; i < 28; i++)
    assert.equal((await attempt(String(i))).retryAfter, 0);
  await attempt("valid", async () => true);
  assert.equal((await attempt("ultimul")).retryAfter, 890);
  assert.equal((await attempt("altul", assert.fail)).retryAfter, 890);
  advance(890);
  assert.equal((await attempt("altul", async () => true)).retryAfter, 0);
});

test("Cererile simultane nu verifică de două ori parola, iar erorile eliberează rezervarea", async () => {
  const { attempt } = setup();
  let calls = 0;
  const verify = async () => {
    calls++;
    return null;
  };
  await Promise.all([attempt("test", verify), attempt("test", verify)]);
  assert.equal(calls, 1);
  await assert.rejects(
    attempt("test", async () => {
      throw new Error();
    }),
  );
  assert.equal((await attempt()).retryAfter, 0);
  assert.equal((await attempt()).retryAfter, 60);
});


// Verificăm blocarea progresivă la introducerea
// repetată a unei parole actuale incorecte.
test("Schimbarea parolei aplică blocarea progresivă", async () => {
  const { changePasswordAttempt, advance } = setup();

  for (const delay of [0, 0, 60, 300, 900, 1800, 1800]) {
    const response = await changePasswordAttempt();

    assert.equal(response.retryAfter, delay);
    assert.equal(response.result, null);

    if (delay) {
      advance(delay);
    }
  }
});


// Verificăm că o schimbare reușită resetează contorul.
test("Schimbarea reușită a parolei resetează contorul", async () => {
  const { changePasswordAttempt } = setup();

  await changePasswordAttempt();
  await changePasswordAttempt();

  const success = await changePasswordAttempt(
    "test",
    async () => ({ success: true }),
  );

  assert.equal(success.retryAfter, 0);
  assert.equal(success.result.success, true);

  const nextAttempt = await changePasswordAttempt();

  assert.equal(nextAttempt.retryAfter, 0);
});


// Verificăm independența dintre autentificare
// și schimbarea parolei.
test("Blocarea schimbării parolei nu afectează autentificarea", async () => {
  const { attempt, changePasswordAttempt } = setup();

  await changePasswordAttempt();
  await changePasswordAttempt();

  const blocked = await changePasswordAttempt();

  assert.equal(blocked.retryAfter, 60);

  const login = await attempt(
    "test",
    async () => ({ id: "test" }),
  );

  assert.equal(login.retryAfter, 0);
  assert.equal(login.user.id, "test");

  // Autentificarea reușită nu resetează celălalt contor.
  const stillBlocked = await changePasswordAttempt();

  assert.equal(stillBlocked.retryAfter, 60);
});


// Erorile interne nu trebuie să incrementeze contorul
// și nici să lase încercarea rezervată.
test("Erorile interne nu blochează schimbarea parolei", async () => {
  const { changePasswordAttempt } = setup();

  for (let i = 0; i < 5; i++) {
    await assert.rejects(
      changePasswordAttempt("test", async () => {
        throw new Error("Eroare simulată");
      }),
      /Eroare simulată/,
    );
  }

  const response = await changePasswordAttempt();

  assert.equal(response.retryAfter, 0);
  assert.equal(response.result, null);
});


// Verificăm că blocarea unui utilizator
// nu afectează celelalte conturi.
test("Limitarea schimbării parolei este independentă pentru fiecare cont", async () => {
  const { changePasswordAttempt } = setup();

  await changePasswordAttempt("U1");
  await changePasswordAttempt("U1");

  const blocked = await changePasswordAttempt("U1");

  assert.equal(blocked.retryAfter, 60);

  const otherAccount = await changePasswordAttempt(
    "U2",
    async () => ({ success: true }),
  );

  assert.equal(otherAccount.retryAfter, 0);
  assert.equal(otherAccount.result.success, true);
});