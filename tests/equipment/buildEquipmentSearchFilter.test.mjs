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

const { EQUIPMENT_GLOBAL_SEARCH_FIELDS } = searchConstants;

// Încărcăm utilitarele și filtrele reale.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");

const directFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentGlobalSearchFilter.ts",
  {
    "@/features/equipment/constants/equipmentSearch.constants": searchConstants,

    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

const placementFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPlacementFilter.ts",
);

// Pregătim repository-urile simulate pentru fiecare test.
function fixture(results = {}) {
  const calls = {
    employees: [],
    projects: [],
    departments: [],
    locations: [],
    stockrooms: [],
    placements: 0,
  };

  // Simulăm căutările după denumire.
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

  // Simulăm repository-ul gestiunilor.
  const stockroomRepo = {
    findStockroomIdsByName: createLookup("stockrooms"),

    async getStockroomPlacements() {
      calls.placements++;

      if (results.placements instanceof Error) {
        throw results.placements;
      }

      return results.placements ?? [];
    },
  };

  // Încărcăm serviciul real de rezolvare a relațiilor.
  const resolverModule = loadModule(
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

      "@/features/departments/server/repositories/departmentRepo": {
        findDepartmentIdsByName: createLookup("departments"),
      },

      "@/features/locations/server/repositories/locationRepo": {
        findLocationIdsByName: createLookup("locations"),
      },

      "@/features/stockrooms/server/repositories/stockroomRepo": stockroomRepo,
    },
  );

  // Încărcăm constructorul real al condițiilor relaționale.
  const relationFilterModule = loadModule(
    "src/features/equipment/server/services/buildEquipmentGlobalRelationFilter.ts",
    {
      "@/features/equipment/server/filters/buildEquipmentPlacementFilter":
        placementFilterModule,

      "@/features/stockrooms/server/repositories/stockroomRepo": stockroomRepo,
    },
  );

  // Încărcăm serviciul principal al căutării globale.
  const { buildEquipmentSearchFilter } = loadModule(
    "src/features/equipment/server/services/buildEquipmentSearchFilter.ts",
    {
      "@/features/equipment/constants/equipmentSearch.constants":
        searchConstants,

      "@/features/equipment/server/filters/buildEquipmentGlobalSearchFilter":
        directFilterModule,

      "@/features/equipment/server/services/resolveEquipmentGlobalSearchRelations":
        resolverModule,

      "@/features/equipment/server/services/buildEquipmentGlobalRelationFilter":
        relationFilterModule,
    },
  );

  return {
    calls,

    // Construim căutarea globală folosind permisiunile utilizatorului.
    async build(search, user = admin) {
      return structuredClone(await buildEquipmentSearchFilter(user, search));
    },
    // Calculăm numărul total de apeluri către repository-uri.
    totalCalls() {
      return Object.values(calls).reduce(
        (total, value) => total + (Array.isArray(value) ? value.length : value),
        0,
      );
    },
  };
}

// Numărul proprietăților directe configurate pentru căutare.
const directFieldsCount = EQUIPMENT_GLOBAL_SEARCH_FIELDS.length;

// Gestiuni sintetice pentru verificarea amplasării.
const placements = [
  {
    id: "G001",
    name: "Gestiune IT",
    departmentId: "D001",
    locationId: "L001",
  },
  {
    id: "G002",
    name: "Gestiune HVAC",
    departmentId: "D002",
    locationId: "L002",
  },
];

// ============================================================
// CĂUTĂRI INACTIVE
// ============================================================

for (const value of [undefined, "", "   ", "A", " A "]) {
  test(`Ignoră căutarea ${JSON.stringify(value)}`, async () => {
    const f = fixture();

    const result = await f.build(value);

    assert.deepEqual(result, {});
    assert.equal(f.totalCalls(), 0);
  });
}

// ============================================================
// CĂUTAREA ÎN PROPRIETĂȚILE DIRECTE
// ============================================================

test("Păstrează toate condițiile directe fără rezultate relaționale", async () => {
  const f = fixture();

  const result = await f.build("Lenovo");

  assert.equal(result.$or.length, directFieldsCount);

  for (const field of EQUIPMENT_GLOBAL_SEARCH_FIELDS) {
    const condition = result.$or.find((entry) => Object.hasOwn(entry, field));

    assert.deepEqual(condition, {
      [field]: {
        $regex: "Lenovo",
        $options: "i",
      },
    });
  }
});

test("Păstrează expresia integrală de căutare", async () => {
  const f = fixture();

  const result = await f.build("Lenovo V15 G4");

  const condition = result.$or.find((entry) => entry.model);

  assert.equal(condition.model.$regex, "Lenovo V15 G4");
});

test("Normalizează expresia înainte de căutare", async () => {
  const f = fixture();

  const result = await f.build("  Lenovo  ");

  assert.equal(result.$or[0].id.$regex, "Lenovo");
  assert.deepEqual(f.calls.employees, ["Lenovo"]);
  assert.deepEqual(f.calls.projects, ["Lenovo"]);
});

test("Neutralizează caracterele speciale pentru proprietățile directe", async () => {
  const f = fixture();

  const result = await f.build("Laptop (15.6)+");

  const condition = result.$or.find((entry) => entry.model);

  assert.equal(condition.model.$regex, "Laptop \\(15\\.6\\)\\+");
});

// ============================================================
// CĂUTAREA ÎN ENTITĂȚILE ASOCIATE
// ============================================================

test("Include responsabilii identificați în căutarea globală", async () => {
  const f = fixture({
    employees: ["E001", "E002"],
  });

  const result = await f.build("Angajat");

  assert.equal(result.$or.length, directFieldsCount + 1);

  assert.deepEqual(
    result.$or.find((entry) => entry.custodianId),
    {
      custodianId: { $in: ["E001", "E002"] },
    },
  );
});

test("Include proiectele identificate în căutarea globală", async () => {
  const f = fixture({
    projects: ["P001"],
  });

  const result = await f.build("Proiect");

  assert.deepEqual(
    result.$or.find((entry) => entry.projectId),
    {
      projectId: { $in: ["P001"] },
    },
  );
});

test("Include gestiunile identificate în căutarea globală", async () => {
  const f = fixture({
    stockrooms: ["G001"],
  });

  const result = await f.build("Gestiune");

  assert.deepEqual(
    result.$or.find((entry) => entry.stockroomId),
    {
      stockroomId: { $in: ["G001"] },
    },
  );

  assert.equal(f.calls.placements, 0);
});

test("Exclude responsabilul fictiv E0000", async () => {
  const f = fixture({
    employees: ["E0000", "E001"],
  });

  const result = await f.build("Test");

  const condition = result.$or.find((entry) => entry.custodianId);

  assert.deepEqual(condition.custodianId.$in, ["E001"]);
});

// ============================================================
// DEPARTAMENTE ȘI LOCAȚII
// ============================================================

test("Include departamentul proprietar și departamentul operațional", async () => {
  const f = fixture({
    departments: ["D001"],
    placements,
  });

  const result = await f.build("IT");

  assert.equal(result.$or.length, directFieldsCount + 2);

  assert.deepEqual(
    result.$or.find((entry) => entry.ownerDepartmentId),
    {
      ownerDepartmentId: { $in: ["D001"] },
    },
  );

  assert.equal(f.calls.departments.length, 1);
  assert.equal(f.calls.placements, 1);
});

test("Include locația moștenită din gestiune", async () => {
  const f = fixture({
    locations: ["L001"],
    placements,
  });

  const result = await f.build("Central");

  const condition = result.$or.find((entry) => entry.$or);

  assert.deepEqual(condition, {
    $or: [
      {
        stockroomId: { $in: ["G001"] },
      },
      {
        locationId: { $in: ["L001"] },
        stockroomId: { $nin: ["G001", "G002"] },
      },
    ],
  });
});

test("Încarcă amplasările o singură dată pentru departamente și locații", async () => {
  const f = fixture({
    departments: ["D001"],
    locations: ["L001"],
    placements,
  });

  await f.build("Central");

  assert.equal(f.calls.placements, 1);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Execută cinci apeluri când nu există rezultate relaționale", async () => {
  const f = fixture();

  await f.build("Lenovo");

  assert.equal(f.totalCalls(), 5);
  assert.equal(f.calls.placements, 0);
});

test("Construiește căutarea completă cu toate relațiile", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
    stockrooms: ["G001"],
    departments: ["D001"],
    locations: ["L001"],
    placements,
  });

  const result = await f.build("Central");

  // Cele nouă proprietăți directe și cele șase relații.
  assert.equal(result.$or.length, directFieldsCount + 6);

  // Cinci căutări după denumire și o citire a amplasărilor.
  assert.equal(f.totalCalls(), 6);

  assert.equal(f.calls.departments.length, 1);
  assert.equal(f.calls.placements, 1);
});

test("Combină toate condițiile principale prin operatorul OR", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
    departments: ["D001"],
    placements,
  });

  const result = await f.build("Test");

  assert.deepEqual(Object.keys(result), ["$or"]);
  assert.ok(Array.isArray(result.$or));
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Propagă erorile de rezolvare a entităților asociate", async () => {
  const f = fixture({
    employees: new Error("Eroare angajați"),
  });

  await assert.rejects(f.build("Test"), /Eroare angajați/);
});

test("Propagă erorile de încărcare a amplasărilor", async () => {
  const f = fixture({
    departments: ["D001"],
    placements: new Error("Eroare gestiuni"),
  });

  await assert.rejects(f.build("Test"), /Eroare gestiuni/);
});

// ============================================================
// AUTORIZAREA CĂUTĂRII GLOBALE
// ============================================================

test("Exclude responsabilul din căutarea globală fără permisiune", async () => {
  const f = fixture({
    employees: ["E001"],
  });

  const result = await f.build("Test", createUser());

  assert.equal(
    result.$or.some((condition) => Object.hasOwn(condition, "custodianId")),
    false,
  );

  assert.equal(f.calls.employees.length, 0);
});

test("Exclude proiectul din căutarea globală fără permisiune", async () => {
  const f = fixture({
    projects: ["P001"],
  });

  const result = await f.build("Test", createUser());

  assert.equal(
    result.$or.some((condition) => Object.hasOwn(condition, "projectId")),
    false,
  );

  assert.equal(f.calls.projects.length, 0);
});

test("Păstrează căutarea directă pentru utilizatorii restricționați", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const result = await f.build("Lenovo", createUser());

  assert.equal(result.$or.length, directFieldsCount);

  assert.deepEqual(
    result.$or.find((condition) => condition.model),
    {
      model: {
        $regex: "Lenovo",
        $options: "i",
      },
    },
  );

  assert.equal(f.totalCalls(), 3);
});

test("Include responsabilul autorizat și exclude proiectul restricționat", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const user = createUser(["employees.view"]);

  const result = await f.build("Test", user);

  assert.deepEqual(
    result.$or.find((condition) => condition.custodianId),
    {
      custodianId: { $in: ["E001"] },
    },
  );

  assert.equal(
    result.$or.some((condition) => condition.projectId),
    false,
  );
});

test("Include proiectul autorizat și exclude responsabilul restricționat", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
  });

  const user = createUser(["projects.view"]);

  const result = await f.build("Test", user);

  assert.deepEqual(
    result.$or.find((condition) => condition.projectId),
    {
      projectId: { $in: ["P001"] },
    },
  );

  assert.equal(
    result.$or.some((condition) => condition.custodianId),
    false,
  );
});
