import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm configurația reală a interogărilor.
const queryConstants = loadModule(
  "src/features/equipment/constants/equipmentQuery.constants.ts",
);

// Încărcăm strategiile de sortare configurate.
const sortConstants = loadModule(
  "src/features/equipment/constants/equipmentSort.constants.ts",
);

// Încărcăm clasa reală pentru erorile de validare.
const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const { EquipmentQueryError } = errorModule;

const { EQUIPMENT_SORT_FIELDS, EQUIPMENT_PAGINATION_CONFIG } = queryConstants;

const { EQUIPMENT_SORT_STRATEGIES } = sortConstants;

// Încărcăm constructorul sortării directe.
const { buildEquipmentDirectSort } = loadModule(
  "src/features/equipment/server/sorting/buildEquipmentDirectSort.ts",
  {
    "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,
  },
);

// Normalizăm obiectele provenite din contextul izolat.
function buildSort(field, direction) {
  return structuredClone(buildEquipmentDirectSort(field, direction));
}

// Verificăm erorile de validare și câmpul respins.
function expectSortError(field, direction, expectedField) {
  assert.throws(
    () => buildSort(field, direction),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.field, expectedField);

      return true;
    },
  );
}

// ============================================================
// SORTAREA IMPLICITĂ
// ============================================================

test("Păstrează sortarea implicită descrescătoare după ID", () => {
  assert.deepEqual(buildSort(), {
    id: -1,
    _id: -1,
  });
});

test("Utilizează câmpul implicit când acesta lipsește", () => {
  const result = buildSort(undefined, "asc");

  assert.deepEqual(result, {
    [EQUIPMENT_PAGINATION_CONFIG.defaultSortField]: 1,
    _id: 1,
  });
});

test("Utilizează direcția implicită când aceasta lipsește", () => {
  assert.deepEqual(buildSort("model"), {
    model: -1,
    _id: -1,
  });
});

// ============================================================
// SORTAREA PROPRIETĂȚILOR DIRECTE
// ============================================================

const directFields = ["id", "type", "model", "series"];

for (const field of directFields) {
  test(`Permite sortarea crescătoare după ${field}`, () => {
    assert.deepEqual(buildSort(field, "asc"), {
      [field]: 1,
      _id: 1,
    });
  });

  test(`Permite sortarea descrescătoare după ${field}`, () => {
    assert.deepEqual(buildSort(field, "desc"), {
      [field]: -1,
      _id: -1,
    });
  });

  test(`Păstrează _id drept criteriu secundar pentru ${field}`, () => {
    const result = buildSort(field, "asc");

    // Ordinea proprietăților determină prioritatea sortării.
    assert.deepEqual(Object.keys(result), [field, "_id"]);
  });
}

// ============================================================
// RESPINGEREA PROPRIETĂȚILOR CALCULATE
// ============================================================

for (const field of ["stockStatus", "assignmentMode"]) {
  test(`Respinge sortarea directă după ${field}`, () => {
    expectSortError(field, "asc", "sortBy");
  });
}

// ============================================================
// RESPINGEREA PROPRIETĂȚILOR RELAȚIONALE
// ============================================================

const relationalFields = [
  "custodianName",
  "projectName",
  "stockroomName",
  "ownerDepartmentName",
  "departmentName",
];

for (const field of relationalFields) {
  test(`Respinge câmpul relațional ${field}`, () => {
    expectSortError(field, "desc", "sortBy");
  });
}

// ============================================================
// PARAMETRI NEACCEPTAȚI
// ============================================================

for (const field of [
  "",
  "unknown",
  "_id",
  "price",
  "notes",
  "stockHistory",
  "createdBy",
  "updatedBy",
]) {
  test(`Respinge câmpul neconfigurat ${JSON.stringify(field)}`, () => {
    expectSortError(field, "asc", "sortBy");
  });
}

for (const direction of [
  "",
  "ASC",
  "DESC",
  "ascending",
  "descending",
  1,
  -1,
  0,
  null,
]) {
  test(`Respinge direcția ${JSON.stringify(direction)}`, () => {
    expectSortError("model", direction, "sortDirection");
  });
}

// ============================================================
// INTEGRITATEA CONFIGURAȚIEI
// ============================================================

test("Toate câmpurile sortabile au o strategie configurată", () => {
  assert.deepEqual(
    Object.keys(EQUIPMENT_SORT_STRATEGIES).sort(),
    [...EQUIPMENT_SORT_FIELDS].sort(),
  );
});

test("Configurația conține exact proprietățile directe acceptate", () => {
  const configuredFields = Object.entries(EQUIPMENT_SORT_STRATEGIES)
    .filter(([, strategy]) => strategy === "direct")
    .map(([field]) => field);

  assert.deepEqual(configuredFields.sort(), [...directFields].sort());
});

test("Sortarea implicită utilizează o proprietate directă", () => {
  const defaultField = EQUIPMENT_PAGINATION_CONFIG.defaultSortField;

  assert.equal(EQUIPMENT_SORT_STRATEGIES[defaultField], "direct");
});

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildEquipmentDirectSort("model", "asc");
  const second = buildEquipmentDirectSort("model", "asc");

  assert.notStrictEqual(first, second);
});

test("Respinge sortarea directă după locația gestiunii", () => {
  expectSortError("locationName", "desc", "sortBy");
});
