import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul filtrului de amplasare.
const { buildEquipmentPlacementFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPlacementFilter.ts",
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(options) {
  return structuredClone(buildEquipmentPlacementFilter(options));
}

// Gestiuni sintetice utilizate pentru verificarea filtrelor.
const stockrooms = [
  {
    id: "G001",
    name: "Gestiune IT",
    departmentId: "D001",
    locationId: "L001",
  },
  {
    id: "G002",
    name: "Gestiune Tablete",
    departmentId: "D001",
    locationId: "L001",
  },
  {
    id: "G003",
    name: "Gestiune HVAC",
    departmentId: "D002",
    locationId: "L002",
  },
];

// ============================================================
// FILTRE INACTIVE
// ============================================================

test("Returnează un filtru gol în lipsa criteriilor", () => {
  assert.deepEqual(buildFilter({ stockrooms }), {});
});

test("Acceptă o listă goală de gestiuni fără filtre active", () => {
  assert.deepEqual(buildFilter({ stockrooms: [] }), {});
});

// ============================================================
// FILTRAREA DUPĂ DEPARTAMENT
// ============================================================

test("Filtrează direct departamentul când nu există gestiuni", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    stockrooms: [],
  });

  assert.deepEqual(result, {
    departmentId: {
      $in: ["D001"],
    },
  });
});

test("Identifică toate gestiunile departamentului selectat", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    stockrooms,
  });

  assert.deepEqual(result, {
    $or: [
      {
        stockroomId: {
          $in: ["G001", "G002"],
        },
      },
      {
        departmentId: {
          $in: ["D001"],
        },
        stockroomId: {
          $nin: ["G001", "G002", "G003"],
        },
      },
    ],
  });
});

test("Acceptă mai multe departamente simultan", () => {
  const result = buildFilter({
    departmentIds: ["D001", "D002"],
    stockrooms,
  });

  assert.deepEqual(result.$or[0].stockroomId.$in, ["G001", "G002", "G003"]);
});

test("Exclude gestiunile care aparțin altui departament", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    stockrooms,
  });

  assert.equal(result.$or[0].stockroomId.$in.includes("G003"), false);

  assert.equal(result.$or[1].stockroomId.$nin.includes("G003"), true);
});

test("Păstrează filtrarea directă când nicio gestiune nu corespunde", () => {
  const result = buildFilter({
    departmentIds: ["D999"],
    stockrooms,
  });

  assert.deepEqual(result, {
    departmentId: {
      $in: ["D999"],
    },
    stockroomId: {
      $nin: ["G001", "G002", "G003"],
    },
  });
});

// ============================================================
// FILTRAREA DUPĂ LOCAȚIE
// ============================================================

test("Filtrează direct locația când nu există gestiuni", () => {
  const result = buildFilter({
    locationIds: ["L001"],
    stockrooms: [],
  });

  assert.deepEqual(result, {
    locationId: {
      $in: ["L001"],
    },
  });
});

test("Identifică toate gestiunile din locația selectată", () => {
  const result = buildFilter({
    locationIds: ["L001"],
    stockrooms,
  });

  assert.deepEqual(result, {
    $or: [
      {
        stockroomId: {
          $in: ["G001", "G002"],
        },
      },
      {
        locationId: {
          $in: ["L001"],
        },
        stockroomId: {
          $nin: ["G001", "G002", "G003"],
        },
      },
    ],
  });
});

test("Acceptă mai multe locații simultan", () => {
  const result = buildFilter({
    locationIds: ["L001", "L002"],
    stockrooms,
  });

  assert.deepEqual(result.$or[0].stockroomId.$in, ["G001", "G002", "G003"]);
});

test("Păstrează filtrarea directă pentru o locație fără gestiuni", () => {
  const result = buildFilter({
    locationIds: ["L999"],
    stockrooms,
  });

  assert.deepEqual(result, {
    locationId: {
      $in: ["L999"],
    },
    stockroomId: {
      $nin: ["G001", "G002", "G003"],
    },
  });
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină departamentul și locația prin operatorul $and", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L001"],
    stockrooms,
  });

  assert.equal(result.$and.length, 2);

  assert.deepEqual(
    result.$and[0],
    buildFilter({
      departmentIds: ["D001"],
      stockrooms,
    }),
  );

  assert.deepEqual(
    result.$and[1],
    buildFilter({
      locationIds: ["L001"],
      stockrooms,
    }),
  );
});

test("Păstrează independente condițiile pentru departament și locație", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L002"],
    stockrooms,
  });

  assert.deepEqual(result.$and[0].$or[0].stockroomId.$in, ["G001", "G002"]);

  assert.deepEqual(result.$and[1].$or[0].stockroomId.$in, ["G003"]);
});

test("Combină filtrele directe când nu există gestiuni", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L001"],
    stockrooms: [],
  });

  assert.deepEqual(result, {
    $and: [
      { departmentId: { $in: ["D001"] } },
      { locationId: { $in: ["L001"] } },
    ],
  });
});

// ============================================================
// COMPATIBILITATEA CU GESTIUNILE ISTORICE
// ============================================================

test("Permite utilizarea departamentului echipamentului pentru gestiuni incomplete", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    stockrooms: [
      ...stockrooms,
      {
        id: "G004",
        name: "Gestiune istorică",
        locationId: "L001",
      },
    ],
  });

  assert.equal(result.$or[1].stockroomId.$nin.includes("G004"), false);
});

test("Permite utilizarea locației echipamentului pentru gestiuni incomplete", () => {
  const result = buildFilter({
    locationIds: ["L001"],
    stockrooms: [
      ...stockrooms,
      {
        id: "G004",
        name: "Gestiune istorică",
        departmentId: "D001",
      },
    ],
  });

  assert.equal(result.$or[1].stockroomId.$nin.includes("G004"), false);
});

test("Tratează valorile null ca proprietăți absente", () => {
  const result = buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L001"],
    stockrooms: [
      {
        id: "G004",
        name: "Gestiune istorică",
        departmentId: null,
        locationId: null,
      },
    ],
  });

  assert.deepEqual(result, {
    $and: [
      { departmentId: { $in: ["D001"] } },
      { locationId: { $in: ["L001"] } },
    ],
  });
});

// ============================================================
// IDENTIFICATORI DUPLICAȚI ȘI LISTE GOALE
// ============================================================

test("Elimină identificatorii de departamente duplicați", () => {
  const result = buildFilter({
    departmentIds: ["D001", "D001", "D002"],
    stockrooms: [],
  });

  assert.deepEqual(result.departmentId.$in, ["D001", "D002"]);
});

test("Păstrează ultima gestiune pentru un identificator duplicat", () => {
  const result = buildFilter({
    departmentIds: ["D002"],
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune inițială",
        departmentId: "D001",
      },
      {
        id: "G001",
        name: "Gestiune actualizată",
        departmentId: "D002",
      },
    ],
  });

  assert.deepEqual(result.$or[0].stockroomId.$in, ["G001"]);
  assert.deepEqual(result.$or[1].stockroomId.$nin, ["G001"]);
});

test("O listă goală de departamente nu elimină restricția", () => {
  const result = buildFilter({
    departmentIds: [],
    stockrooms,
  });

  assert.deepEqual(result.departmentId.$in, []);
});

test("O listă goală de locații nu elimină restricția", () => {
  const result = buildFilter({
    locationIds: [],
    stockrooms,
  });

  assert.deepEqual(result.locationId.$in, []);
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică lista originală de gestiuni", () => {
  const original = structuredClone(stockrooms);

  buildFilter({
    departmentIds: ["D001"],
    locationIds: ["L001"],
    stockrooms,
  });

  assert.deepEqual(stockrooms, original);
});
