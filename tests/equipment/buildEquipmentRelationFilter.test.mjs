import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm implementările reale ale filtrelor MongoDB.
const directFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentRelationIdFilter.ts",
);

const resolvedFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentResolvedRelationFilter.ts",
);

const placementFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPlacementFilter.ts",
);

// Pregătim repository-urile simulate și memorăm apelurile.
function fixture(results = {}) {
  const calls = {
    employees: [],
    projects: [],
    departments: [],
    locations: [],
    stockrooms: [],
    placements: 0,
  };

  // Simulăm căutările după denumirea entităților.
  function createLookup(resource) {
    return async (name) => {
      calls[resource].push(name);

      const result = results[resource];

      if (result instanceof Error) {
        throw result;
      }

      if (typeof result === "function") {
        return result(name);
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
    "src/features/equipment/server/services/resolveEquipmentRelationFilters.ts",
    {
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

  // Încărcăm serviciul principal cu toate filtrele reale.
  const { buildEquipmentRelationFilter } = loadModule(
    "src/features/equipment/server/services/buildEquipmentRelationFilter.ts",
    {
      "@/features/equipment/server/filters/buildEquipmentRelationIdFilter":
        directFilterModule,

      "@/features/equipment/server/filters/buildEquipmentResolvedRelationFilter":
        resolvedFilterModule,

      "@/features/equipment/server/filters/buildEquipmentPlacementFilter":
        placementFilterModule,

      "@/features/equipment/server/services/resolveEquipmentRelationFilters":
        resolverModule,

      "@/features/stockrooms/server/repositories/stockroomRepo": stockroomRepo,
    },
  );

  return {
    calls,

    async build(filters) {
      return structuredClone(await buildEquipmentRelationFilter(filters));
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

// Gestiuni sintetice pentru testarea amplasării.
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
// FILTRE INACTIVE
// ============================================================

test("Returnează un filtru gol în lipsa parametrilor", async () => {
  const f = fixture();

  assert.deepEqual(await f.build(), {});
  assert.equal(f.totalCalls(), 0);
});

test("Ignoră filtrele fără legătură cu entitățile asociate", async () => {
  const f = fixture();

  const result = await f.build({
    type: "Laptop",
    model: "Model Test",
    stockStatus: "Atribuit",
    assignmentMode: "mobile",
  });

  assert.deepEqual(result, {});
  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// IDENTIFICATORI DIRECȚI
// ============================================================

test("Filtrează după identificatori fără interogări suplimentare", async () => {
  const f = fixture();

  const filters = {
    custodianId: "E001",
    projectId: "P001",
    stockroomId: "G001",
    originRoomId: "G002",
    ownerDepartmentId: "D001",
  };

  assert.deepEqual(await f.build(filters), filters);
  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// FILTRAREA DUPĂ DENUMIRE
// ============================================================

test("Rezolvă responsabilul după nume", async () => {
  const f = fixture({
    employees: ["E001", "E002"],
  });

  const result = await f.build({
    custodianName: "Angajat",
  });

  assert.deepEqual(result, {
    custodianId: { $in: ["E001", "E002"] },
  });

  assert.equal(f.totalCalls(), 1);
});

test("Rezolvă proiectul după denumire", async () => {
  const f = fixture({
    projects: ["P001"],
  });

  const result = await f.build({
    projectName: "Proiect",
  });

  assert.deepEqual(result, {
    projectId: { $in: ["P001"] },
  });

  assert.equal(f.totalCalls(), 1);
});

test("Rezolvă gestiunea fără încărcarea amplasărilor", async () => {
  const f = fixture({
    stockrooms: ["G001"],
  });

  const result = await f.build({
    stockroomName: "IT",
  });

  assert.deepEqual(result, {
    stockroomId: { $in: ["G001"] },
  });

  assert.equal(f.calls.placements, 0);
});

test("Departamentul proprietar nu necesită încărcarea gestiunilor", async () => {
  const f = fixture({
    departments: ["D001"],
  });

  const result = await f.build({
    ownerDepartmentName: "IT",
  });

  assert.deepEqual(result, {
    ownerDepartmentId: { $in: ["D001"] },
  });

  assert.equal(f.calls.placements, 0);
});

// ============================================================
// OPRIREA ANTICIPATĂ A PROCESĂRII
// ============================================================

test("Returnează null pentru un responsabil inexistent", async () => {
  const f = fixture();

  const result = await f.build({
    custodianName: "Inexistent",
  });

  assert.equal(result, null);
});

test("Returnează null când singurul responsabil este E0000", async () => {
  const f = fixture({
    employees: ["E0000"],
  });

  const result = await f.build({
    custodianName: "Rezervă",
  });

  assert.equal(result, null);
});

test("Nu încarcă gestiunile dacă un filtru activ nu are rezultate", async () => {
  const f = fixture({
    projects: [],
    placements,
  });

  const result = await f.build({
    projectName: "Inexistent",
    departmentId: "D001",
  });

  assert.equal(result, null);
  assert.equal(f.calls.placements, 0);
});

// ============================================================
// INTERSECȚIA IDENTIFICATORILOR
// ============================================================

test("Acceptă un departament compatibil cu denumirea selectată", async () => {
  const f = fixture({
    departments: ["D001", "D002"],
  });

  const result = await f.build({
    departmentId: "D001",
    departmentName: "Test",
  });

  assert.deepEqual(result, {
    departmentId: { $in: ["D001"] },
  });
});

test("Respinge departamentele incompatibile fără citirea gestiunilor", async () => {
  const f = fixture({
    departments: ["D002"],
  });

  const result = await f.build({
    departmentId: "D001",
    departmentName: "HVAC",
  });

  assert.equal(result, null);
  assert.equal(f.calls.placements, 0);
});

test("Respinge locațiile incompatibile fără citirea gestiunilor", async () => {
  const f = fixture({
    locations: ["L002"],
  });

  const result = await f.build({
    locationId: "L001",
    locationName: "Locație",
  });

  assert.equal(result, null);
  assert.equal(f.calls.placements, 0);
});

// ============================================================
// AMPLASAREA ECHIPAMENTELOR
// ============================================================

test("Aplică departamentul moștenit din gestiune", async () => {
  const f = fixture({ placements });

  const result = await f.build({
    departmentId: "D001",
  });

  assert.deepEqual(result, {
    $or: [
      {
        stockroomId: { $in: ["G001"] },
      },
      {
        departmentId: { $in: ["D001"] },
        stockroomId: { $nin: ["G001", "G002"] },
      },
    ],
  });

  assert.equal(f.calls.placements, 1);
});

test("Aplică locația moștenită din gestiune", async () => {
  const f = fixture({ placements });

  const result = await f.build({
    locationId: "L002",
  });

  assert.deepEqual(result, {
    $or: [
      {
        stockroomId: { $in: ["G002"] },
      },
      {
        locationId: { $in: ["L002"] },
        stockroomId: { $nin: ["G001", "G002"] },
      },
    ],
  });

  assert.equal(f.calls.placements, 1);
});

test("Încarcă gestiunile o singură dată pentru ambele filtre", async () => {
  const f = fixture({ placements });

  const result = await f.build({
    departmentId: "D001",
    locationId: "L001",
  });

  assert.equal(result.$and.length, 2);
  assert.equal(f.calls.placements, 1);
  assert.equal(f.totalCalls(), 1);
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Nu suprascrie filtrul direct cu filtrul după denumire", async () => {
  const f = fixture({
    employees: ["E001", "E002"],
  });

  const result = await f.build({
    custodianId: "E001",
    custodianName: "Angajat",
  });

  assert.deepEqual(result, {
    $and: [{ custodianId: "E001" }, { custodianId: { $in: ["E001", "E002"] } }],
  });
});

test("Combină identificatorii, denumirile și amplasarea", async () => {
  const f = fixture({
    employees: ["E001"],
    placements,
  });

  const result = await f.build({
    projectId: "P001",
    custodianName: "Angajat",
    departmentId: "D001",
  });

  assert.equal(result.$and.length, 3);

  assert.deepEqual(result.$and[0], {
    projectId: "P001",
  });

  assert.deepEqual(result.$and[1], {
    custodianId: { $in: ["E001"] },
  });

  assert.ok(Array.isArray(result.$and[2].$or));
  assert.equal(f.totalCalls(), 2);
});

test("Reutilizează căutarea departamentului proprietar și operațional", async () => {
  const f = fixture({
    departments: ["D001"],
    placements,
  });

  const result = await f.build({
    ownerDepartmentName: "IT",
    departmentName: "IT",
  });

  assert.equal(result.$and.length, 2);
  assert.equal(f.calls.departments.length, 1);
  assert.equal(f.calls.placements, 1);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Propagă erorile serviciului de rezolvare", async () => {
  const f = fixture({
    employees: new Error("Eroare angajați"),
  });

  await assert.rejects(f.build({ custodianName: "Test" }), /Eroare angajați/);
});

test("Propagă erorile de încărcare a gestiunilor", async () => {
  const f = fixture({
    placements: new Error("Eroare gestiuni"),
  });

  await assert.rejects(f.build({ departmentId: "D001" }), /Eroare gestiuni/);
});
