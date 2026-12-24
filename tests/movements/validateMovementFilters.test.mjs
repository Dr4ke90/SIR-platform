import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementValidators } from "../helpers/loadMovementValidators.mjs";

const { MovementError, validateMovementFilters } = loadMovementValidators();

// Construim parametrii unei interogări HTTP.
function createParams(values = {}) {
  return new URLSearchParams(values);
}

// Verificăm clasa erorii, codul HTTP și câmpul afectat.
function expectMovementError(callback, field) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, 400);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un obiect gol în lipsa filtrelor", () => {
  const result = validateMovementFilters(createParams());

  assert.deepEqual(structuredClone(result), {});
});

// ============================================================
// VALIDAREA TIPURILOR DE MIȘCARE
// ============================================================

const movementTypes = [
  "handover",
  "return",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
];

for (const type of movementTypes) {
  test(`Acceptă filtrarea după tipul ${type}`, () => {
    const result = validateMovementFilters(createParams({ type }));

    assert.equal(result.type, type);
  });
}

test("Respinge tipurile de mișcare invalide", () => {
  const invalidTypes = [
    "",
    "unknown",
    "HANDOVER",
    "transfer",
    "null",
    "__proto__",
    "constructor",
  ];

  for (const type of invalidTypes) {
    expectMovementError(
      () => validateMovementFilters(createParams({ type })),
      "type",
    );
  }
});

// ============================================================
// VALIDAREA IDENTIFICATORILOR DOCUMENTELOR
// ============================================================

test("Acceptă toate prefixele proceselor-verbale", () => {
  const ids = [
    "P0001",
    "R0001",
    "TA0001",
    "TG0001",
    "TL0001",
    "TP0001",
    "SR0001",
  ];

  for (const id of ids) {
    const result = validateMovementFilters(createParams({ id }));

    assert.equal(result.id, id);
  }
});

test("Acceptă documentele cu numere mai mari de 9999", () => {
  const result = validateMovementFilters(createParams({ id: "P10000" }));

  assert.equal(result.id, "P10000");
});

test("Respinge identificatorii de document invalizi", () => {
  const invalidIds = [
    "",
    "ABC0001",
    "P",
    "R",
    "TA",
    "P-0001",
    "P001A",
    "P1.5",
    "12345",
    "p0001",
    "P1",
    "P001",
    "P0000",
    "R0000",
    "TA0000",
    "TG0000",
    "TL0000",
    "TP0000",
  ];

  for (const id of invalidIds) {
    expectMovementError(
      () => validateMovementFilters(createParams({ id })),
      "id",
    );
  }
});

test("Normalizează identificatorul documentului", () => {
  const result = validateMovementFilters(createParams({ id: "  P0001  " }));

  assert.equal(result.id, "P0001");
});

// ============================================================
// VALIDAREA IDENTIFICATORILOR ECHIPAMENTELOR
// ============================================================

test("Acceptă prefixele CIT, CTB și CTM", () => {
  for (const equipmentId of ["CIT0001", "CTB0001", "CTM0001"]) {
    const result = validateMovementFilters(createParams({ equipmentId }));

    assert.equal(result.equipmentId, equipmentId);
  }
});

test("Respinge identificatorii de echipament invalizi", () => {
  const invalidIds = [
    "",
    "XXX0001",
    "CIT",
    "CTB",
    "CTM",
    "CIT-001",
    "CTBABC",
    "CTM1.5",
  ];

  for (const equipmentId of invalidIds) {
    expectMovementError(
      () => validateMovementFilters(createParams({ equipmentId })),
      "equipmentId",
    );
  }
});

// ============================================================
// VALIDAREA PARTICIPANȚILOR
// ============================================================

const identifierFields = [
  ["employeeId", "E0001"],
  ["stockroomId", "11111111-1111-4111-8111-111111111111"],
  ["projectId", "PJ0001"],
  ["departmentId", "22222222-2222-4222-8222-222222222222"],
  ["locationId", "33333333-3333-4333-8333-333333333333"],
  ["createdBy", "U0001"],
];

for (const [field, value] of identifierFields) {
  test(`Acceptă identificatorul valid pentru ${field}`, () => {
    const result = validateMovementFilters(createParams({ [field]: value }));

    assert.equal(result[field], value);
  });

  test(`Respinge identificatorii invalizi pentru ${field}`, () => {
    const invalidValues = [
      "",
      "   ",
      "ID 001",
      "ID.001",
      "ID/001",
      "ID@001",
      "{}",
      "[]",
    ];

    for (const invalidValue of invalidValues) {
      expectMovementError(
        () => validateMovementFilters(createParams({ [field]: invalidValue })),
        field,
      );
    }
  });
}

// ============================================================
// VALIDAREA DATELOR CALENDARISTICE
// ============================================================

test("Acceptă o dată calendaristică validă", () => {
  const result = validateMovementFilters(
    createParams({ dateFrom: "2026-01-15" }),
  );

  assert.ok(result.dateFrom instanceof Date);
});

test("Acceptă data de 29 februarie într-un an bisect", () => {
  const result = validateMovementFilters(
    createParams({ dateFrom: "2024-02-29" }),
  );

  assert.equal(result.dateFrom.toISOString(), "2024-02-28T22:00:00.000Z");
});

test("Respinge data de 29 februarie într-un an nebisect", () => {
  expectMovementError(
    () => validateMovementFilters(createParams({ dateFrom: "2026-02-29" })),
    "dateFrom",
  );
});

test("Respinge datele calendaristice inexistente", () => {
  const invalidDates = [
    "2026-02-30",
    "2026-02-31",
    "2026-04-31",
    "2026-13-01",
    "2026-00-01",
    "2026-01-00",
    "2026-01-32",
  ];

  for (const dateFrom of invalidDates) {
    expectMovementError(
      () => validateMovementFilters(createParams({ dateFrom })),
      "dateFrom",
    );
  }
});

test("Respinge formatele calendaristice neacceptate", () => {
  const invalidFormats = [
    "",
    "22.12.2026",
    "22/12/2026",
    "2026/12/22",
    "2026-1-1",
    "2026-12-22T10:00:00Z",
    "invalid",
  ];

  for (const dateTo of invalidFormats) {
    expectMovementError(
      () => validateMovementFilters(createParams({ dateTo })),
      "dateTo",
    );
  }
});

test("Respinge intervalele calendaristice inversate", () => {
  expectMovementError(
    () =>
      validateMovementFilters(
        createParams({
          dateFrom: "2026-12-22",
          dateTo: "2026-12-01",
        }),
      ),
    "dateTo",
  );
});

test("Acceptă filtrarea unei singure zile", () => {
  const result = validateMovementFilters(
    createParams({
      dateFrom: "2026-12-22",
      dateTo: "2026-12-22",
    }),
  );

  assert.ok(result.dateFrom < result.dateTo);
});

// ============================================================
// FUSUL ORAR AL ROMÂNIEI
// ============================================================

test("Convertește corect ora de iarnă în UTC", () => {
  const result = validateMovementFilters(
    createParams({
      dateFrom: "2026-12-22",
      dateTo: "2026-12-22",
    }),
  );

  assert.equal(result.dateFrom.toISOString(), "2026-12-21T22:00:00.000Z");

  assert.equal(result.dateTo.toISOString(), "2026-12-22T21:59:59.999Z");
});

test("Convertește corect ora de vară în UTC", () => {
  const result = validateMovementFilters(
    createParams({
      dateFrom: "2026-07-15",
      dateTo: "2026-07-15",
    }),
  );

  assert.equal(result.dateFrom.toISOString(), "2026-07-14T21:00:00.000Z");

  assert.equal(result.dateTo.toISOString(), "2026-07-15T20:59:59.999Z");
});

test("Gestionează ziua trecerii la ora de vară", () => {
  const result = validateMovementFilters(
    createParams({
      dateFrom: "2026-03-29",
      dateTo: "2026-03-29",
    }),
  );

  // Ziua are 23 de ore.
  const duration = result.dateTo.getTime() - result.dateFrom.getTime() + 1;

  assert.equal(duration, 23 * 60 * 60 * 1000);
});

test("Gestionează ziua trecerii la ora de iarnă", () => {
  const result = validateMovementFilters(
    createParams({
      dateFrom: "2026-10-25",
      dateTo: "2026-10-25",
    }),
  );

  // Ziua are 25 de ore.
  const duration = result.dateTo.getTime() - result.dateFrom.getTime() + 1;

  assert.equal(duration, 25 * 60 * 60 * 1000);
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Acceptă combinarea filtrelor disponibile", () => {
  const result = validateMovementFilters(
    createParams({
      id: "P0001",
      type: "handover",
      employeeId: "E0001",
      projectId: "PJ0001",
      equipmentId: "CIT0001",
      createdBy: "U0001",
      dateFrom: "2026-01-01",
      dateTo: "2026-12-31",
    }),
  );

  assert.equal(result.id, "P0001");
  assert.equal(result.type, "handover");
  assert.equal(result.employeeId, "E0001");
  assert.equal(result.projectId, "PJ0001");
  assert.equal(result.equipmentId, "CIT0001");
  assert.equal(result.createdBy, "U0001");

  assert.ok(result.dateFrom instanceof Date);
  assert.ok(result.dateTo instanceof Date);
});

test("Exclude parametrii de paginare din rezultatul filtrelor", () => {
  const result = validateMovementFilters(
    createParams({
      type: "handover",
      page: "2",
      pageSize: "50",
      sortBy: "date",
      sortDirection: "desc",
    }),
  );

  assert.deepEqual(structuredClone(result), {
    type: "handover",
  });
});

test("Nu modifică parametrii originali", () => {
  const params = createParams({
    employeeId: "  E0001  ",
    dateFrom: "2026-01-01",
  });

  const original = params.toString();

  validateMovementFilters(params);

  assert.equal(params.toString(), original);
});

// ============================================================
// FILTRAREA DOCUMENTELOR DE SCHIMBARE RESPONSABIL
// ============================================================

test("Acceptă filtrarea simultană după tip și identificator SR", () => {
  const result = validateMovementFilters(
    createParams({
      type: "responsibilityTransfer",
      id: "SR0001",
    }),
  );

  assert.equal(result.type, "responsibilityTransfer");
  assert.equal(result.id, "SR0001");
});

test("Acceptă seria SR după depășirea numărului 9999", () => {
  const result = validateMovementFilters(createParams({ id: "SR10000" }));

  assert.equal(result.id, "SR10000");
});

test("Normalizează spațiile identificatorului SR", () => {
  const result = validateMovementFilters(createParams({ id: "  SR0001  " }));

  assert.equal(result.id, "SR0001");
});

test("Respinge identificatorii SR invalizi", () => {
  const invalidIds = [
    "SR",
    "SR1",
    "SR001",
    "SR0000",
    "SR-0001",
    "SRABCD",
    "SR0001A",
    "SR 0001",
  ];

  for (const id of invalidIds) {
    expectMovementError(
      () => validateMovementFilters(createParams({ id })),
      "id",
    );
  }
});
