import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomUUID } from "node:crypto";
import ts from "typescript";

// Modelele sunt simulate. Nu încărcăm MongoDB sau configurația aplicației.
function setup() {
  const audit = [];
  let actor = { id: "A", role: "admin" };
  const roles = new Map();
  const account = { id: "U1", role: "user" };
  const Role = {
    create: async (role) => roles.set(role._id, role),
    findById: (id) => ({ lean: async () => roles.get(id) }),
    updateOne: async ({ _id }, { $set }) => {
      Object.assign(roles.get(_id), $set);
      return { matchedCount: 1 };
    },
    deleteOne: async ({ _id }) => ({ deletedCount: Number(roles.delete(_id)) }),
  };
  const modules = {
    "node:crypto": { randomUUID },
    "server-only": {},
    "@/features/audit/server/audit": {
      audit: async (...args) => audit.push(args),
    },
    react: { useCallback: (callback) => callback },
    "@/features/auth/client/contexts/AuthContext": {
      useUser: () => ({ user: actor }),
    },
    mongoose: { Schema: class {}, models: { AccessRole: Role } },
    "@/features/users/server/models/user.model": {
      default: {
        exists: async ({ accessRole }) => account.accessRole === accessRole,
        updateOne: async ({ id, role, active }, { $set }) => {
          if (active && account.active === active.$ne)
            return { matchedCount: 0 };
          if (id !== account.id || role !== account.role)
            return { matchedCount: 0 };
          Object.assign(account, $set);
          return { matchedCount: 1 };
        },
      },
    },
    "@/features/auth/server/session": {
      requireSession: async (role) =>
        !actor
          ? new Response(null, { status: 401 })
          : role && actor.role !== role
            ? new Response(null, { status: 403 })
            : actor,
    },
  };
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
      Error,
      require(name) {
        assert.ok(Object.hasOwn(modules, name), name);
        return modules[name];
      },
    });
    modules["@/" + path] = exports;
    return exports;
  }
  const policy = (modules["../policy"] = load("features/permissions/policy"));
  modules["../models/permissionPackage.model"] = load(
    "features/permissions/server/models/permissionPackage.model",
  );
  modules["./repositories/permissionPackage.repository"] = load(
    "features/permissions/server/repositories/permissionPackage.repository",
  );
  const service = load("features/permissions/server/permissionPackages");
  return {
    ...load("features/permissions/client/usePermissions"),
    ...policy,
    ...service,
    ...load("features/permissions/server/deviceAccess"),
    ...load("features/permissions/server/requirePermission"),
    audit,
    api: load("app/api/permissions/route"),
    roles,
    account,
    as(user) {
      actor = user;
    },
  };
}

test("Administrator, cont existent, cont nou și rol dispărut", async () => {
  const s = setup();
  assert.ok(s.can({ role: "admin" }, "employees", "edit"));
  assert.equal(
    (await s.getUserEffectivePermissions(s.account)).length,
    s.permissions.length,
  );
  for (const accessRole of ["none", "inexistent"]) {
    assert.equal(
      (await s.getUserEffectivePermissions({ ...s.account, accessRole }))
        .length,
      0,
    );
  }
  assert.equal(s.needsDirectory({ role: "user", rights: [] }), false);
});

test("Creare, atribuire, excepții, modificare și ștergere de rol", async () => {
  const s = setup();
  const save = {
    action: "save",
    id: "",
    name: "Gestionar",
    rights: ["equipment.view", "equipment.edit"],
  };
  assert.equal((await s.api.PUT({ json: async () => save })).status, 204);
  const packageId = [...s.roles.keys()][0];
  assert.equal(s.audit[0][0], "roleCreated");
  assert.equal(s.audit[0][1], "A");
  assert.equal(s.audit[0][2].packageId, packageId);
  const assign = {
    action: "assign",
    userId: "U1",
    packageId,
    allow: ["employees.view"],
    deny: ["equipment.edit"],
  };
  await s.updatePermissionPolicy(assign);
  const rights = () => s.getUserEffectivePermissions(s.account);
  assert.deepEqual([...(await rights())], ["employees.view", "equipment.view"]);
  await s.updatePermissionPolicy({
    ...save,
    id: packageId,
    rights: ["projects.view"],
  });
  assert.deepEqual([...(await rights())], ["employees.view", "projects.view"]);
  await assert.rejects(
    s.updatePermissionPolicy({ action: "delete", id: packageId }),
  );
  await s.updatePermissionPolicy({
    ...assign,
    packageId: "none",
    allow: [],
    deny: [],
  });
  await s.updatePermissionPolicy({ action: "delete", id: packageId });
  assert.equal(s.roles.size, 0);
});

test("Drepturi invalide, roluri rezervate și interdicții individuale", async () => {
  const s = setup();
  const base = {
    action: "assign",
    userId: "U1",
    packageId: "standard",
    allow: [],
    deny: [],
  };
  for (const payload of [
    { ...base, allow: ["users.edit"] },
    { ...base, packageId: "admin" },
    { ...base, allow: ["projects.view"], deny: ["projects.view"] },
    { action: "delete", id: "standard" },
  ])
    await assert.rejects(s.updatePermissionPolicy(payload));
  await s.updatePermissionPolicy({ ...base, deny: ["projects.view"] });
  const granted = await s.getUserEffectivePermissions(s.account);
  for (const key of [
    "projects.edit",
    "projects.create",
    "handovers.create",
    "returns.create",
    "requirements.create",
  ]) {
    assert.equal(granted.includes(key), false);
  }
});

test("Serverul refuză operații nepermise și administrarea de către utilizatori obișnuiți", async () => {
  const s = setup();
  s.as(null);
  assert.equal((await s.requirePermission("projects", "view")).status, 401);
  s.as({ role: "user", rights: ["projects.view"] });
  assert.equal((await s.requirePermission("projects", "view")).role, "user");
  assert.equal((await s.requirePermission("projects", "edit")).status, 403);
  assert.equal((await s.api.GET()).status, 403);
  assert.equal((await s.api.PUT({})).status, 403);
});

test("Echipamentele, telefoanele și tabletele au permisiuni separate", () => {
  const s = setup();
  const actor = {
    role: "user",
    rights: ["phones.view", "phones.create", "phones.edit"],
  };
  const phone = { id: "CTM0001", category: "Telefoane", type: "Telefon" };
  assert.ok(s.canRegister(actor, phone));
  assert.ok(!s.canRegister(actor, { ...phone, id: "CTB0002" }));
  assert.ok(s.editable(actor, phone, { model: "Nou" }));
  assert.ok(!s.editable(actor, { id: "CIT0001" }, { type: "Telefon" }));
  assert.ok(!s.editable(actor, { id: "CTB0001" }, { model: "Nou" }));
});

test("Fiecare operație API verifică dreptul corespunzător", () => {
  // Modulele care expun endpoint-uri CRUD proprii.
  const resources = [
    "employees",
    "projects",
    "requirements",
    "entries",
    "handovers",
    "returns",
    "equipment",
  ];

  // Asociem metodele HTTP cu permisiunile necesare.
  const methods = {
    GET: "view",
    POST: "create",
    PUT: "edit",
  };

  let count = 0;

  for (const resource of resources) {
    const folder = resource;

    // Verificăm atât colecția, cât și operațiile individuale.
    for (const suffix of ["", "[id]/"]) {
      const file = new URL(
        `../../src/app/api/${folder}/${suffix}route.ts`,
        import.meta.url,
      );

      const source = readFileSync(file, "utf8");

      for (const handler of source.split("export async function ").slice(1)) {
        const method = handler.split("(")[0];

        // Inventarul utilizează permisiunile comune pentru
        // echipamente, telefoane și tablete.
        const target =
          resource === "equipment" ? "inventory" : JSON.stringify(resource);

        // Verificăm permisiunea corespunzătoare metodei HTTP.
        assert.ok(
          handler.includes(
            `await requirePermission(${target}, "${methods[method]}")`,
          ),
          `Lipsește verificarea permisiunii pentru ${method} ${folder}`,
        );

        // Verificăm oprirea operațiunii în cazul accesului refuzat.
        assert.ok(
          handler.includes(
            "if (sessionUser instanceof Response) return sessionUser;",
          ),
          `Lipsește tratarea accesului refuzat pentru ${method} ${folder}`,
        );

        count++;
      }
    }
  }

  // Verificăm cele patru operații principale ale fiecăruia
  // dintre cele șapte module cu endpoint-uri dedicate.
  assert.equal(count, 28);
});

test("Rolul poate fi schimbat doar după reactivare", async () => {
  const s = setup();
  const body = {
    action: "assign",
    userId: "U1",
    packageId: "viewer",
    allow: [],
    deny: [],
  };
  s.account.active = false;
  await assert.rejects(s.updatePermissionPolicy(body));
  s.account.active = true;
  await s.updatePermissionPolicy(body);
  assert.equal(s.account.accessRole, "viewer");
});

test("usePermissions oferă funcția de acces folosită de tabele fără catalogul Admin", () => {
  const s = setup();
  assert.equal(typeof s.usePermissions(), "function");
  assert.equal(s.usePermissions()("equipment", "edit"), true);
  s.as({ role: "user", rights: ["equipment.view"] });
  const allowed = s.usePermissions();
  assert.equal(allowed("equipment"), true);
  assert.equal(allowed("equipment", "edit"), false);
  assert.equal(allowed("employees"), false);
  s.as(null);
  assert.equal(s.usePermissions()("equipment"), false);
});
