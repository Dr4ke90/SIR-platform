import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const password = "date sintetice pentru test";
const profile = { name: "Test", username: "test", role: "user" };

// Folosim un depozit local care întoarce deliberat și câmpurile confidențiale.
function setup() {
  const audit = [];
  let actor = { id: "A", role: "admin" };
  let locked = true;
  ("../../utils/passwordPolicy");
  const account = {
    ...profile,
    id: "B",
    active: true,
    createdBy: "A",
    password: "hash-test",
    sessionVersion: "versiune-test",
    mustChangePassword: false,
    save: async () => {},
  };
  const modules = {
    "server-only": {},
    // Simulăm angajații existenți în modulul HR.
    "@/features/employees/server/services/employeeService": {
      readEmployeeById: async (id) => {
        if (id === "E9999") return null;

        return {
          id,
          name: "Angajat Test",
          status: id === "E0002" ? "Inactiv" : "Activ",
        };
      },
    },
    "@/features/audit/server/audit": {
      audit: async (...args) => audit.push(args),
    },
    bcrypt: { default: { compare: async (value) => value === password } },
    "../repositories/usersRepo": {
      getAllUsers: async () => [account],
      getUserById: async () => ({ ...account }),
      getUserByUsername: async () => account,
      usernameTaken: async (name) => name === "ocupat",
      employeeTaken: async (id) => id === "E0003",
      createUser: async (fields) => Object.assign(account, fields),
      editAccount: async (_, changes) => Object.assign(account, changes),
      recordLogin: async () => true,
    },
    "@/features/auth/server/services/loginAttempt.service": {
      accountBlocks: async () => new Map(locked ? [["test", 123]] : []),
      unlockAccount: async () => {
        locked = false;
      },
    },
    "@/features/auth/server/session": {
      requireSession: async (role) =>
        role && actor.role !== role
          ? new Response(null, { status: 403 })
          : actor,
    },
  };
  function load(path) {
    const file = new URL("../../src/" + path + ".ts", import.meta.url);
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
      Response,
      TextEncoder,
      require(name) {
        assert.ok(Object.hasOwn(modules, name), name);
        return modules[name];
      },
    });
    modules["@/" + path] = exports;
    return exports;
  }
  load("features/permissions/policy");
  modules["../constants/password.constants"] = load(
    "features/auth/constants/password.constants",
  );

  modules["../../../auth/utils/passwordPolicy"] = load(
    "features/auth/utils/passwordPolicy",
  );
  modules["../../constants/usersConstants"] = load(
    "features/users/constants/usersConstants",
  );
  const service = (modules["./services/usersService"] = load(
    "features/users/server/services/usersService",
  ));
  load("features/users/server/accountResponse");
  const collection = load("app/api/users/route");
  const item = load("app/api/users/[id]/route");
  const params = { params: Promise.resolve({ id: "B" }) };
  return {
    audit,
    service,
    account,
    ordinary() {
      actor = {
        id: "B",
        role: "user",
        rights: ["requirements.view", "requirements.create", "projects.view"],
      };
    },
    list: collection.GET,
    get: () => item.GET(null, params),
    create: (body) => collection.POST({ json: async () => body }),
    update: (body) => item.PUT({ json: async () => body }, params),
  };
}

test("Răspunsurile nu expun parola, hash-ul, versiunea sau flagul intern", async () => {
  const s = setup();
  const responses = [
    await s.create({ ...profile, password }),
    await s.list(),
    await s.get(),
    await s.update({ action: "edit", profile: { ...profile, password } }),
    await s.update({ action: "reset", password, mustChangePassword: true }),
    await s.list(),
    await s.get(),
  ];
  assert.deepEqual(
    s.audit.map(([action]) => action),
    ["create", "edit", "reset"],
  );
  assert.doesNotMatch(
    JSON.stringify(s.audit),
    /password|hash-test|versiune-test|date sintetice|sessionVersion/i,
  );
  for (const response of responses) {
    assert.ok(response.ok);
    assert.doesNotMatch(
      await response.text(),
      /password|hash-test|versiune-test|date sintetice|sessionVersion/i,
    );
  }
});

test("Editarea profilului nu schimbă parola. Resetarea nu acceptă parole scurte sau trunchiate", async () => {
  const s = setup();
  await s.update({ action: "edit", profile: { ...profile, password } });
  assert.equal(s.account.password, "hash-test");
  for (const value of ["scurt", "ș".repeat(37)]) {
    assert.equal(
      (await s.update({ action: "reset", password: value })).status,
      400,
    );
  }
  assert.equal(
    (await s.create({ ...profile, username: "ocupat", password })).status,
    409,
  );
});

test("Un utilizator obișnuit primește doar numele și ID-ul și nu poate reseta parole", async () => {
  const s = setup();
  s.ordinary();
  assert.deepEqual((await (await s.list()).json()).data, [
    { id: "B", name: "Test" },
  ]);
  assert.equal((await s.update({ action: "reset", password })).status, 403);
  assert.equal((await s.get()).status, 403);
});

test("Dezactivare, reactivare, deblocare și protecția administratorului propriu", async () => {
  const s = setup();
  await s.update({ action: "deactivate" });
  assert.equal(await s.service.loginUser("test", password), null);
  await s.update({ action: "activate" });
  assert.ok(await s.service.loginUser("test", password));
  await s.update({ action: "unlock" });
  assert.equal((await (await s.get()).json()).data.blockedUntil, 0);
  await assert.rejects(
    s.service.updateUser("A", { action: "deactivate" }, "A"),
    { status: 403 },
  );
  await assert.rejects(
    s.service.updateUser("A", { action: "edit", profile }, "A"),
    { status: 403 },
  );
});

test("Parola temporară trebuie schimbată înainte de conectare", async () => {
  const s = setup();
  s.account.mustChangePassword = true;
  await assert.rejects(s.service.completeLogin(s.account), { status: 428 });
  await assert.rejects(s.service.completeLogin(s.account, password), {
    status: 400,
  });
  assert.ok(
    await s.service.completeLogin(s.account, "o altă valoare sintetică"),
  );
  assert.equal(s.account.mustChangePassword, false);
});

test("Un cont inactiv permite doar reactivarea, apoi poate fi editat", async () => {
  const s = setup();
  s.account.active = false;
  for (const action of ["edit", "reset", "deactivate", "unlock"]) {
    assert.equal((await s.update({ action, password, profile })).status, 409);
  }
  assert.equal(s.account.password, "hash-test");
  assert.equal((await s.update({ action: "activate" })).status, 200);
  assert.equal((await s.update({ action: "edit", profile })).status, 200);
});

// ============================================================
// ASOCIEREA UTILIZATORULUI CU ANGAJATUL
// ============================================================

test("Permite crearea unui cont asociat unui angajat activ", async () => {
  const s = setup();

  const response = await s.create({
    ...profile,
    password,
    employeeId: "E0001",
  });

  assert.ok(response.ok);
  assert.equal(s.account.employeeId, "E0001");
});

test("Permite asocierea unui angajat la editare", async () => {
  const s = setup();

  const response = await s.update({
    action: "edit",
    profile: { ...profile, employeeId: "E0001" },
  });

  assert.ok(response.ok);
  assert.equal(s.account.employeeId, "E0001");
});

test("Permite eliminarea asocierii existente", async () => {
  const s = setup();
  s.account.employeeId = "E0001";

  const response = await s.update({
    action: "edit",
    profile: { ...profile, employeeId: null },
  });

  assert.ok(response.ok);
  assert.equal(s.account.employeeId, null);
});

test("Păstrează asocierea dacă proprietatea nu este transmisă", async () => {
  const s = setup();
  s.account.employeeId = "E0001";

  await s.update({
    action: "edit",
    profile,
  });

  assert.equal(s.account.employeeId, "E0001");
});

// Verificăm situațiile în care asocierea este interzisă.
for (const [employeeId, status] of [
  ["E0000", 400],
  ["E0002", 409],
  ["E0003", 409],
  ["E9999", 404],
  [123, 400],
]) {
  test(`Respinge asocierea invalidă ${employeeId}`, async () => {
    const s = setup();

    const response = await s.update({
      action: "edit",
      profile: { ...profile, employeeId },
    });

    assert.equal(response.status, status);
    assert.equal(s.account.employeeId, undefined);
  });
}

test("Utilizatorii obișnuiți nu văd asocierile altor conturi", async () => {
  const s = setup();
  s.account.employeeId = "E0001";

  s.ordinary();

  const response = await s.list();

  assert.ok(response.ok);
  assert.doesNotMatch(await response.text(), /employeeId|E0001/);
});
