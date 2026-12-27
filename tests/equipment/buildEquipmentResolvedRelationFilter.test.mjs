import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul filtrelor relaționale rezolvate.
const { buildEquipmentResolvedRelationFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentResolvedRelationFilter.ts",
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(filters) {
  return structuredClone(buildEquipmentResolvedRelationFilter(filters));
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
// CONFIGURAREA RELAȚIILOR DIRECTE
// ============================================================

const relations = [
  {
    source: "custodianIds",
    target: "custodianId",
    ids: ["E001", "E002"],
  },
  {
    source: "projectIds",
    target: "projectId",
    ids: ["P001", "P002"],
  },
  {
    source: "stockroomIds",
    target: "stockroomId",
    ids: ["G001", "G002"],
  },
  {
    source: "ownerDepartmentIds",
    target: "ownerDepartmentId",
    ids: ["D001", "D002"],
  },
];

// Verificăm aceleași reguli pentru fiecare relație directă.
for (const { source, target, ids } of relations) {
  test(`Construiește filtrul $in pentru ${source}`, () => {
    assert.deepEqual(buildFilter({ [source]: ids }), {
      [target]: {
        $in: ids,
      },
    });
  });

  test(`Acceptă un singur identificator pentru ${source}`, () => {
    assert.deepEqual(buildFilter({ [source]: [ids[0]] }), {
      [target]: {
        $in: [ids[0]],
      },
    });
  });

  test(`Păstrează lista goală pentru ${source}`, () => {
    assert.deepEqual(buildFilter({ [source]: [] }), {
      [target]: {
        $in: [],
      },
    });
  });

  test(`Ignoră valoarea undefined pentru ${source}`, () => {
    assert.deepEqual(buildFilter({ [source]: undefined }), {});
  });
}

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină toate relațiile directe", () => {
  const result = buildFilter({
    custodianIds: ["E001", "E002"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
    ownerDepartmentIds: ["D001"],
  });

  assert.deepEqual(result, {
    custodianId: {
      $in: ["E001", "E002"],
    },
    projectId: {
      $in: ["P001"],
    },
    stockroomId: {
      $in: ["G001"],
    },
    ownerDepartmentId: {
      $in: ["D001"],
    },
  });
});

test("Combină responsabilul cu proiectul", () => {
  const result = buildFilter({
    custodianIds: ["E001"],
    projectIds: ["P001", "P002"],
  });

  assert.deepEqual(result, {
    custodianId: { $in: ["E001"] },
    projectId: { $in: ["P001", "P002"] },
  });
});

test("Combină gestiunea cu departamentul proprietar", () => {
  const result = buildFilter({
    stockroomIds: ["G001", "G002"],
    ownerDepartmentIds: ["D001"],
  });

  assert.deepEqual(result, {
    stockroomId: { $in: ["G001", "G002"] },
    ownerDepartmentId: { $in: ["D001"] },
  });
});

// ============================================================
// SEPARAREA RESPONSABILITĂȚILOR
// ============================================================

test("Ignoră departamentele operaționale și locațiile", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L001"],
  });

  assert.deepEqual(result, {});
});

test("Păstrează doar relațiile directe dintr-o selecție mixtă", () => {
  const result = buildFilter({
    ownerDepartmentIds: ["D001"],
    departmentIds: ["D002"],
    locationIds: ["L001"],
    custodianIds: ["E001"],
  });

  assert.deepEqual(result, {
    ownerDepartmentId: { $in: ["D001"] },
    custodianId: { $in: ["E001"] },
  });
});

test("Ignoră proprietățile necunoscute", () => {
  const result = buildFilter({
    unknownIds: ["X001"],
  });

  assert.deepEqual(result, {});
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică obiectul original primit", () => {
  const filters = Object.freeze({
    custodianIds: Object.freeze(["E001", "E002"]),
    projectIds: Object.freeze(["P001"]),
  });

  const original = structuredClone(filters);

  buildFilter(filters);

  assert.deepEqual(filters, original);
});

test("Returnează obiecte independente la apeluri succesive", () => {
  const filters = {
    projectIds: ["P001"],
  };

  const first = buildEquipmentResolvedRelationFilter(filters);
  const second = buildEquipmentResolvedRelationFilter(filters);

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.projectId, second.projectId);
});
