import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul filtrelor pentru entitățile asociate.
const { buildEquipmentRelationIdFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentRelationIdFilter.ts",
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(filters) {
  return structuredClone(buildEquipmentRelationIdFilter(filters));
}

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un filtru gol în lipsa parametrilor", () => {
  assert.deepEqual(buildFilter(), {});
});

test("Returnează un filtru gol pentru un obiect gol", () => {
  assert.deepEqual(buildFilter({}), {});
});

// ============================================================
// IDENTIFICATORI DIRECȚI
// ============================================================

const relationIds = {
  custodianId: "E0001",
  projectId: "PJ0001",
  stockroomId: "G001",
  originRoomId: "G002",
  ownerDepartmentId: "D001",
};

// Verificăm individual fiecare identificator acceptat.
for (const [field, value] of Object.entries(relationIds)) {
  test(`Filtrează exact după ${field}`, () => {
    assert.deepEqual(buildFilter({ [field]: value }), {
      [field]: value,
    });
  });
}

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină toți identificatorii direcți", () => {
  assert.deepEqual(buildFilter(relationIds), relationIds);
});

test("Combină responsabilul cu proiectul", () => {
  const filters = {
    custodianId: "E0001",
    projectId: "PJ0001",
  };

  assert.deepEqual(buildFilter(filters), filters);
});

test("Combină gestiunea cu departamentul proprietar", () => {
  const filters = {
    stockroomId: "G001",
    ownerDepartmentId: "D001",
  };

  assert.deepEqual(buildFilter(filters), filters);
});

test("Păstrează distincte gestiunea curentă și gestiunea de origine", () => {
  const filters = {
    stockroomId: "G001",
    originRoomId: "G002",
  };

  assert.deepEqual(buildFilter(filters), filters);
});

// ============================================================
// SEPARAREA RESPONSABILITĂȚILOR
// ============================================================

test("Ignoră departamentul operațional și locația", () => {
  assert.deepEqual(
    buildFilter({
      departmentId: "D002",
      locationId: "L001",
    }),
    {},
  );
});

test("Păstrează doar departamentul proprietar dintre cele două departamente", () => {
  assert.deepEqual(
    buildFilter({
      ownerDepartmentId: "D001",
      departmentId: "D002",
    }),
    {
      ownerDepartmentId: "D001",
    },
  );
});

test("Ignoră denumirile entităților asociate", () => {
  assert.deepEqual(
    buildFilter({
      custodianName: "Angajat Test",
      projectName: "Proiect Test",
      stockroomName: "Gestiune Test",
      ownerDepartmentName: "IT",
      departmentName: "Tehnic",
      locationName: "Locație Test",
    }),
    {},
  );
});

test("Ignoră proprietățile directe ale echipamentului", () => {
  assert.deepEqual(
    buildFilter({
      id: "CIT0001",
      type: "Laptop",
      category: "Sisteme-it",
      model: "Model Test",
      series: "SN001",
    }),
    {},
  );
});

test("Ignoră statusul și modul de alocare", () => {
  assert.deepEqual(
    buildFilter({
      stockStatus: "Atribuit",
      assignmentMode: "mobile",
    }),
    {},
  );
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Ignoră proprietățile necunoscute", () => {
  assert.deepEqual(
    buildFilter({
      projectId: "PJ0001",
      unknownField: "Test",
    }),
    {
      projectId: "PJ0001",
    },
  );
});

test("Nu modifică obiectul original primit", () => {
  const filters = Object.freeze({ ...relationIds });
  const original = { ...filters };

  buildFilter(filters);

  assert.deepEqual(filters, original);
});

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildEquipmentRelationIdFilter(relationIds);
  const second = buildEquipmentRelationIdFilter(relationIds);

  assert.notStrictEqual(first, second);
});
