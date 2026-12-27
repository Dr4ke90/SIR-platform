import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm politica reală de autorizare.
const policy = loadModule("src/features/permissions/policy.ts");

// Utilizator implicit pentru testele existente cu acces complet.
const admin = {
  role: "admin",
  rights: [],
};

// Construim utilizatori cu permisiuni personalizate.
function createUser(rights = []) {
  return {
    role: "user",
    rights: ["equipment.view", ...rights],
  };
}

// Încărcăm configurația reală a căutării globale.
const searchConstants = loadModule(
  "src/features/equipment/constants/equipmentSearch.constants.ts",
);

const { EQUIPMENT_GLOBAL_SEARCH_CONFIG } = searchConstants;

// Pregătim repository-urile simulate și memorăm apelurile.
function fixture(results = {}) {
  const calls = {
    employees: [],
    projects: [],
    stockrooms: [],
    departments: [],
    locations: [],
  };

  // Simulăm căutările fără acces la MongoDB.
  function createLookup(resource) {
    return async (name) => {
      calls[resource].push(name);

      const result = results[resource];

      if (result instanceof Error) {
        throw result;
      }

      return result ?? [];
    };
  }

  const { resolveEquipmentGlobalSearchRelations } = loadModule(
    "src/features/equipment/server/services/resolveEquipmentGlobalSearchRelations.ts",
    {
      "@/features/permissions/policy": policy,
      "@/features/equipment/constants/equipmentSearch.constants":
        searchConstants,

      "@/features/employees/server/repositories/employeeRepo": {
        findEmployeeIdsByName: createLookup("employees"),
      },

      "@/features/projects/server/repositories/projectRepo": {
        findProjectIdsByName: createLookup("projects"),
      },

      "@/features/stockrooms/server/repositories/stockroomRepo": {
        findStockroomIdsByName: createLookup("stockrooms"),
      },

      "@/features/departments/server/repositories/departmentRepo": {
        findDepartmentIdsByName: createLookup("departments"),
      },

      "@/features/locations/server/repositories/locationRepo": {
        findLocationIdsByName: createLookup("locations"),
      },
    },
  );

  return {
    calls,

    // Utilizăm implicit administratorul pentru testele existente.
    // Permitem transmiterea unui utilizator cu acces restricționat.
    async resolve(search, user = admin) {
      return structuredClone(
        await resolveEquipmentGlobalSearchRelations(user, search),
      );
    },

    // Calculăm numărul total de apeluri către repository-uri.
    totalCalls() {
      return Object.values(calls).reduce(
        (total, entries) => total + entries.length,
        0,
      );
    },
  };
}

// ============================================================
// CĂUTĂRI INACTIVE
// ============================================================

for (const value of [undefined, "", "   ", "\t\n"]) {
  test(`Nu interoghează repository-urile pentru ${JSON.stringify(value)}`, async () => {
    const f = fixture();

    const result = await f.resolve(value);

    assert.deepEqual(result, {});
    assert.equal(f.totalCalls(), 0);
  });
}

test("Ignoră căutările sub lungimea minimă", async () => {
  const f = fixture();

  const value = "A".repeat(EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH - 1);

  const result = await f.resolve(value);

  assert.deepEqual(result, {});
  assert.equal(f.totalCalls(), 0);
});

test("Verifică lungimea după eliminarea spațiilor", async () => {
  const f = fixture();

  const result = await f.resolve("  A  ");

  assert.deepEqual(result, {});
  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Execută exact cinci apeluri pentru o căutare activă", async () => {
  const f = fixture();

  await f.resolve("Test");

  assert.equal(f.totalCalls(), 5);
});

test("Apelează fiecare repository o singură dată", async () => {
  const f = fixture();

  await f.resolve("Test");

  for (const calls of Object.values(f.calls)) {
    assert.equal(calls.length, 1);
  }
});

test("Transmite expresia normalizată tuturor repository-urilor", async () => {
  const f = fixture();

  await f.resolve("  Proiect Central  ");

  for (const calls of Object.values(f.calls)) {
    assert.deepEqual(calls, ["Proiect Central"]);
  }
});

test("Păstrează expresia integrală de căutare", async () => {
  const f = fixture();

  await f.resolve("Lenovo V15 G4");

  for (const calls of Object.values(f.calls)) {
    assert.deepEqual(calls, ["Lenovo V15 G4"]);
  }
});

// ============================================================
// REZOLVAREA RELAȚIILOR
// ============================================================

test("Returnează un obiect gol când nu există corespondențe", async () => {
  const f = fixture();

  assert.deepEqual(await f.resolve("Inexistent"), {});
});

test("Returnează identificatorii responsabililor", async () => {
  const f = fixture({
    employees: ["E001", "E002"],
  });

  assert.deepEqual(await f.resolve("Test"), {
    custodianIds: ["E001", "E002"],
  });
});

test("Returnează identificatorii proiectelor", async () => {
  const f = fixture({
    projects: ["P001", "P002"],
  });

  assert.deepEqual(await f.resolve("Test"), {
    projectIds: ["P001", "P002"],
  });
});

test("Returnează identificatorii gestiunilor", async () => {
  const f = fixture({
    stockrooms: ["G001"],
  });

  assert.deepEqual(await f.resolve("Test"), {
    stockroomIds: ["G001"],
  });
});

test("Returnează identificatorii locațiilor", async () => {
  const f = fixture({
    locations: ["L001"],
  });

  assert.deepEqual(await f.resolve("Test"), {
    locationIds: ["L001"],
  });
});

test("Reutilizează rezultatele pentru ambele tipuri de departamente", async () => {
  const f = fixture({
    departments: ["D001", "D002"],
  });

  const result = await f.resolve("Test");

  assert.deepEqual(result, {
    ownerDepartmentIds: ["D001", "D002"],
    departmentIds: ["D001", "D002"],
  });

  assert.equal(f.calls.departments.length, 1);
});

// ============================================================
// RESPONSABILUL FICTIV
// ============================================================

test("Exclude responsabilul fictiv E0000", async () => {
  const f = fixture({
    employees: ["E0000", "E001", "E002"],
  });

  assert.deepEqual(await f.resolve("Test"), {
    custodianIds: ["E001", "E002"],
  });
});

test("Ignoră rezultatul format exclusiv din responsabilul fictiv", async () => {
  const f = fixture({
    employees: ["E0000"],
  });

  assert.deepEqual(await f.resolve("Rezervă"), {});
});

// ============================================================
// COMBINAREA REZULTATELOR
// ============================================================

test("Combină toate entitățile identificate", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
    stockrooms: ["G001"],
    departments: ["D001"],
    locations: ["L001"],
  });

  const result = await f.resolve("Central");

  assert.deepEqual(result, {
    custodianIds: ["E001"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
    ownerDepartmentIds: ["D001"],
    departmentIds: ["D001"],
    locationIds: ["L001"],
  });

  assert.equal(f.totalCalls(), 5);
});

test("Păstrează rezultatele când unele entități nu au corespondențe", async () => {
  const f = fixture({
    employees: [],
    projects: ["P001"],
    stockrooms: [],
    departments: [],
    locations: ["L001"],
  });

  assert.deepEqual(await f.resolve("Central"), {
    projectIds: ["P001"],
    locationIds: ["L001"],
  });
});

test("Nu returnează proprietăți cu liste goale", async () => {
  const f = fixture({
    employees: [],
    projects: [],
    stockrooms: [],
    departments: [],
    locations: [],
  });

  const result = await f.resolve("Test");

  assert.equal(Object.keys(result).length, 0);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const resource of [
  "employees",
  "projects",
  "stockrooms",
  "departments",
  "locations",
]) {
  test(`Propagă erorile repository-ului ${resource}`, async () => {
    const f = fixture({
      [resource]: new Error("Eroare simulată"),
    });

    await assert.rejects(f.resolve("Test"), /Eroare simulată/);
  });
}

// ============================================================
// AUTORIZAREA CĂUTĂRILOR RELAȚIONALE
// ============================================================

test("Nu interoghează angajații fără employees.view", async () => {
  const f = fixture({
    employees: ["E001"],
  });

  const result = await f.resolve("Test", createUser());

  assert.equal(f.calls.employees.length, 0);
  assert.equal(Object.hasOwn(result, "custodianIds"), false);
});

test("Nu interoghează proiectele fără projects.view", async () => {
  const f = fixture({
    projects: ["P001"],
  });

  const result = await f.resolve("Test", createUser());

  assert.equal(f.calls.projects.length, 0);
  assert.equal(Object.hasOwn(result, "projectIds"), false);
});

test("Execută doar trei căutări pentru accesul exclusiv la inventar", async () => {
  const f = fixture();

  await f.resolve("Test", createUser());

  assert.equal(f.totalCalls(), 3);
  assert.equal(f.calls.employees.length, 0);
  assert.equal(f.calls.projects.length, 0);
  assert.equal(f.calls.departments.length, 1);
  assert.equal(f.calls.locations.length, 1);
  assert.equal(f.calls.stockrooms.length, 1);
});

test("Accesul la angajați nu oferă acces la proiecte", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const user = createUser(["employees.view"]);

  const result = await f.resolve("Test", user);

  assert.deepEqual(result, {
    custodianIds: ["E001"],
  });

  assert.equal(f.calls.employees.length, 1);
  assert.equal(f.calls.projects.length, 0);
  assert.equal(f.totalCalls(), 4);
});

test("Accesul la proiecte nu oferă acces la angajați", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const user = createUser(["projects.view"]);

  const result = await f.resolve("Test", user);

  assert.deepEqual(result, {
    projectIds: ["P001"],
  });

  assert.equal(f.calls.employees.length, 0);
  assert.equal(f.calls.projects.length, 1);
  assert.equal(f.totalCalls(), 4);
});

test("Utilizatorul cu ambele permisiuni poate căuta toate relațiile", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const user = createUser(["employees.view", "projects.view"]);

  const result = await f.resolve("Test", user);

  assert.deepEqual(result, {
    custodianIds: ["E001"],
    projectIds: ["P001"],
  });

  assert.equal(f.totalCalls(), 5);
});

test("Administratorul păstrează accesul complet", async () => {
  const f = fixture();

  await f.resolve("Test", admin);

  assert.equal(f.totalCalls(), 5);
});

test("Nu execută interogări neautorizate chiar dacă acestea ar eșua", async () => {
  const f = fixture({
    employees: new Error("Interogare neautorizată"),
    projects: new Error("Interogare neautorizată"),
    departments: ["D001"],
  });

  const result = await f.resolve("Test", createUser());

  assert.deepEqual(result, {
    ownerDepartmentIds: ["D001"],
    departmentIds: ["D001"],
  });

  assert.equal(f.totalCalls(), 3);
});
