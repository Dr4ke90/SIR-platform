import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Pregătim repository-urile simulate și memorăm apelurile
// pentru a verifica numărul interogărilor solicitate.
function fixture(results = {}) {
  const calls = {
    employees: [],
    projects: [],
    departments: [],
    locations: [],
    stockrooms: [],
  };

  // Simulăm căutarea unei entități după denumire.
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

  const { resolveEquipmentRelationFilters } = loadModule(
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

      "@/features/stockrooms/server/repositories/stockroomRepo": {
        findStockroomIdsByName: createLookup("stockrooms"),
      },
    },
  );

  return {
    calls,

    // Normalizăm rezultatul provenit din contextul izolat.
    async resolve(filters) {
      return structuredClone(await resolveEquipmentRelationFilters(filters));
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
// FILTRE INACTIVE
// ============================================================

test("Nu interoghează repository-urile în lipsa filtrelor", async () => {
  const f = fixture();

  const result = await f.resolve();

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {},
  });

  assert.equal(f.totalCalls(), 0);
});

test("Ignoră proprietățile directe ale echipamentului", async () => {
  const f = fixture();

  const result = await f.resolve({
    id: "CIT001",
    type: "Laptop",
    model: "Model Test",
    stockStatus: "Atribuit",
    assignmentMode: "mobile",
  });

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {},
  });

  assert.equal(f.totalCalls(), 0);
});

test("Identificatorii direcți nu declanșează căutări după nume", async () => {
  const f = fixture();

  await f.resolve({
    custodianId: "E001",
    projectId: "P001",
    stockroomId: "G001",
    originRoomId: "G002",
    ownerDepartmentId: "D001",
    departmentId: "D002",
    locationId: "L001",
  });

  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// REZOLVAREA INDIVIDUALĂ A FILTRELOR
// ============================================================

const relations = [
  {
    resource: "employees",
    field: "custodianName",
    resultField: "custodianIds",
    ids: ["E001", "E002"],
  },
  {
    resource: "projects",
    field: "projectName",
    resultField: "projectIds",
    ids: ["P001", "P002"],
  },
  {
    resource: "stockrooms",
    field: "stockroomName",
    resultField: "stockroomIds",
    ids: ["G001", "G002"],
  },
  {
    resource: "departments",
    field: "ownerDepartmentName",
    resultField: "ownerDepartmentIds",
    ids: ["D001"],
  },
  {
    resource: "departments",
    field: "departmentName",
    resultField: "departmentIds",
    ids: ["D002"],
  },
  {
    resource: "locations",
    field: "locationName",
    resultField: "locationIds",
    ids: ["L001"],
  },
];

for (const { resource, field, resultField, ids } of relations) {
  test(`Rezolvă exclusiv filtrul ${field}`, async () => {
    const f = fixture({
      [resource]: ids,
    });

    const result = await f.resolve({
      [field]: "Test",
    });

    assert.deepEqual(result, {
      hasMatches: true,
      filters: {
        [resultField]: ids,
      },
    });

    assert.deepEqual(f.calls[resource], ["Test"]);
    assert.equal(f.totalCalls(), 1);
  });

  test(`Returnează hasMatches false pentru ${field} fără rezultate`, async () => {
    const f = fixture();

    const result = await f.resolve({
      [field]: "Inexistent",
    });

    assert.deepEqual(result, {
      hasMatches: false,
    });

    assert.equal(f.totalCalls(), 1);
  });
}

// ============================================================
// RESPONSABILUL FICTIV
// ============================================================

test("Exclude responsabilul fictiv E0000", async () => {
  const f = fixture({
    employees: ["E0000", "E001", "E002"],
  });

  const result = await f.resolve({
    custodianName: "Test",
  });

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {
      custodianIds: ["E001", "E002"],
    },
  });
});

test("Returnează fără rezultate când există doar E0000", async () => {
  const f = fixture({
    employees: ["E0000"],
  });

  const result = await f.resolve({
    custodianName: "Rezervă",
  });

  assert.deepEqual(result, {
    hasMatches: false,
  });
});

// ============================================================
// REUTILIZAREA CĂUTĂRILOR
// ============================================================

test("Reutilizează căutarea aceluiași departament", async () => {
  const f = fixture({
    departments: ["D001"],
  });

  const result = await f.resolve({
    ownerDepartmentName: "IT",
    departmentName: "IT",
  });

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {
      ownerDepartmentIds: ["D001"],
      departmentIds: ["D001"],
    },
  });

  assert.equal(f.calls.departments.length, 1);
});

test("Normalizează spațiile înainte de reutilizarea căutării", async () => {
  const f = fixture({
    departments: ["D001"],
  });

  await f.resolve({
    ownerDepartmentName: " IT ",
    departmentName: "IT",
  });

  assert.deepEqual(f.calls.departments, ["IT"]);
});

test("Caută separat departamentele cu denumiri diferite", async () => {
  const f = fixture({
    departments: (name) => (name === "IT" ? ["D001"] : ["D002"]),
  });

  const result = await f.resolve({
    ownerDepartmentName: "IT",
    departmentName: "HVAC",
  });

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {
      ownerDepartmentIds: ["D001"],
      departmentIds: ["D002"],
    },
  });

  assert.equal(f.calls.departments.length, 2);
});

test("Nu reutilizează cache-ul între cereri diferite", async () => {
  const f = fixture({
    departments: ["D001"],
  });

  await f.resolve({ departmentName: "IT" });
  await f.resolve({ departmentName: "IT" });

  assert.equal(f.calls.departments.length, 2);
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Rezolvă simultan toate filtrele relaționale", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: ["P001"],
    stockrooms: ["G001"],
    departments: ["D001"],
    locations: ["L001"],
  });

  const result = await f.resolve({
    custodianName: "Angajat",
    projectName: "Proiect",
    stockroomName: "Gestiune",
    ownerDepartmentName: "IT",
    departmentName: "IT",
    locationName: "Locație",
  });

  assert.deepEqual(result, {
    hasMatches: true,
    filters: {
      custodianIds: ["E001"],
      projectIds: ["P001"],
      stockroomIds: ["G001"],
      ownerDepartmentIds: ["D001"],
      departmentIds: ["D001"],
      locationIds: ["L001"],
    },
  });

  // Cele șase filtre necesită doar cinci apeluri,
  // deoarece departamentul căutat este identic.
  assert.equal(f.totalCalls(), 5);
});

test("Un singur filtru fără rezultate invalidează selecția completă", async () => {
  const f = fixture({
    employees: ["E001"],
    projects: [],
    locations: ["L001"],
  });

  const result = await f.resolve({
    custodianName: "Angajat",
    projectName: "Inexistent",
    locationName: "Locație",
  });

  assert.deepEqual(result, {
    hasMatches: false,
  });
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const { resource, field } of relations) {
  test(`Propagă erorile repository-ului pentru ${field}`, async () => {
    const f = fixture({
      [resource]: new Error("Eroare simulată"),
    });

    await assert.rejects(f.resolve({ [field]: "Test" }), /Eroare simulată/);
  });
}
