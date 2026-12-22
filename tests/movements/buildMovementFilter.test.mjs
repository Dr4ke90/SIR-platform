import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția de construire a filtrelor.
const { buildMovementFilter } = loadModule(
  "src/features/movements/server/filters/buildMovementFilter.ts",
);

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un obiect gol în lipsa filtrelor", () => {
  const result = buildMovementFilter();

  assert.deepEqual(structuredClone(result), {});
});

test("Returnează un obiect gol pentru un obiect fără proprietăți", () => {
  const result = buildMovementFilter({});

  assert.deepEqual(structuredClone(result), {});
});

// ============================================================
// FILTRE SIMPLE
// ============================================================

test("Filtrează după identificatorul documentului", () => {
  const result = buildMovementFilter({
    id: "P0001",
  });

  assert.deepEqual(structuredClone(result), {
    id: "P0001",
  });
});

test("Filtrează după tipul mișcării", () => {
  const result = buildMovementFilter({
    type: "handover",
  });

  assert.deepEqual(structuredClone(result), {
    type: "handover",
  });
});

test("Filtrează după autorul documentului", () => {
  const result = buildMovementFilter({
    createdBy: "USR001",
  });

  assert.deepEqual(structuredClone(result), {
    createdBy: "USR001",
  });
});

test("Filtrează după echipamentul inclus în document", () => {
  const result = buildMovementFilter({
    equipmentId: "CIT0001",
  });

  assert.deepEqual(structuredClone(result), {
    "items.equipmentId": "CIT0001",
  });
});

// ============================================================
// FILTRE PENTRU SURSĂ ȘI DESTINAȚIE
// ============================================================

const partyFilters = [
  ["employeeId", "EMP001"],
  ["stockroomId", "STK001"],
  ["projectId", "PRJ001"],
  ["departmentId", "DEP001"],
  ["locationId", "LOC001"],
];

// Verificăm automat că fiecare proprietate este căutată
// atât în sursa, cât și în destinația documentului.
for (const [field, value] of partyFilters) {
  test(`Filtrează după ${field} în sursă și destinație`, () => {
    const result = buildMovementFilter({
      [field]: value,
    });

    assert.deepEqual(structuredClone(result), {
      $and: [
        {
          $or: [
            { [`source.${field}`]: value },
            { [`destination.${field}`]: value },
          ],
        },
      ],
    });
  });
}

// ============================================================
// FILTRE CALENDARISTICE
// ============================================================

test("Filtrează după data de început", () => {
  const dateFrom = new Date("2026-01-01T00:00:00.000Z");

  const result = buildMovementFilter({ dateFrom });

  assert.deepEqual(structuredClone(result), {
    date: {
      $gte: dateFrom,
    },
  });
});

test("Filtrează după data de sfârșit", () => {
  const dateTo = new Date("2026-12-31T23:59:59.999Z");

  const result = buildMovementFilter({ dateTo });

  assert.deepEqual(structuredClone(result), {
    date: {
      $lte: dateTo,
    },
  });
});

test("Construiește corect intervalul calendaristic", () => {
  const dateFrom = new Date("2026-01-01T00:00:00.000Z");
  const dateTo = new Date("2026-12-31T23:59:59.999Z");

  const result = buildMovementFilter({
    dateFrom,
    dateTo,
  });

  assert.deepEqual(structuredClone(result), {
    date: {
      $gte: dateFrom,
      $lte: dateTo,
    },
  });
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină filtrarea după angajat și gestiune", () => {
  const result = buildMovementFilter({
    employeeId: "EMP001",
    stockroomId: "STK001",
  });

  assert.deepEqual(structuredClone(result), {
    $and: [
      {
        $or: [
          { "source.employeeId": "EMP001" },
          { "destination.employeeId": "EMP001" },
        ],
      },
      {
        $or: [
          { "source.stockroomId": "STK001" },
          { "destination.stockroomId": "STK001" },
        ],
      },
    ],
  });
});

test("Combină filtrele simple cu filtrele participanților", () => {
  const result = buildMovementFilter({
    type: "handover",
    employeeId: "EMP001",
    equipmentId: "CIT0001",
    createdBy: "USR001",
  });

  assert.deepEqual(structuredClone(result), {
    type: "handover",
    createdBy: "USR001",
    "items.equipmentId": "CIT0001",

    $and: [
      {
        $or: [
          { "source.employeeId": "EMP001" },
          { "destination.employeeId": "EMP001" },
        ],
      },
    ],
  });
});

test("Permite combinarea tuturor filtrelor disponibile", () => {
  const dateFrom = new Date("2026-01-01T00:00:00.000Z");
  const dateTo = new Date("2026-12-31T23:59:59.999Z");

  const result = buildMovementFilter({
    id: "P0001",
    type: "handover",
    createdBy: "USR001",
    equipmentId: "CIT0001",
    employeeId: "EMP001",
    stockroomId: "STK001",
    projectId: "PRJ001",
    departmentId: "DEP001",
    locationId: "LOC001",
    dateFrom,
    dateTo,
  });

  assert.equal(result.id, "P0001");
  assert.equal(result.type, "handover");
  assert.equal(result.createdBy, "USR001");
  assert.equal(result["items.equipmentId"], "CIT0001");

  assert.equal(result.$and.length, 5);

  assert.equal(result.date.$gte.getTime(), dateFrom.getTime());
  assert.equal(result.date.$lte.getTime(), dateTo.getTime());

  for (const condition of result.$and) {
    assert.equal(condition.$or.length, 2);
  }
});

// ============================================================
// INTEGRITATEA FILTRELOR
// ============================================================

test("Ignoră proprietățile necunoscute", () => {
  const result = buildMovementFilter({
    type: "return",
    unknownField: "test",
    unauthorizedField: true,
  });

  assert.deepEqual(structuredClone(result), {
    type: "return",
  });
});

test("Ignoră proprietățile cu valoarea undefined", () => {
  const result = buildMovementFilter({
    type: undefined,
    employeeId: undefined,
    stockroomId: undefined,
    dateFrom: undefined,
    dateTo: undefined,
  });

  assert.deepEqual(structuredClone(result), {});
});

test("Nu modifică obiectul original primit", () => {
  const filters = {
    employeeId: "EMP001",
    stockroomId: "STK001",
    equipmentId: "CIT0001",
    dateFrom: new Date("2026-01-01T00:00:00.000Z"),
  };

  const original = structuredClone(filters);

  buildMovementFilter(filters);

  assert.deepEqual(filters, original);
});
