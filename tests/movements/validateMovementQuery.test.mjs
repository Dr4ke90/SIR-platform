import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementValidators } from "../helpers/loadMovementValidators.mjs";

const { MovementError, validateMovementQuery } = loadMovementValidators();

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
// INTEROGĂRI VALIDE
// ============================================================

test("Returnează configurația implicită fără parametri", () => {
  const result = validateMovementQuery(createParams());

  assert.deepEqual(structuredClone(result), {
    page: 1,
    pageSize: 25,
    sortBy: "date",
    sortDirection: "desc",
    filters: {},
  });
});

test("Acceptă o interogare completă", () => {
  const result = validateMovementQuery(
    createParams({
      page: "3",
      pageSize: "50",
      sortBy: "createdAt",
      sortDirection: "asc",
      type: "handover",
      employeeId: "E0001",
      projectId: "PJ0001",
      equipmentId: "CIT0001",
      createdBy: "U0001",
    }),
  );

  assert.deepEqual(structuredClone(result), {
    page: 3,
    pageSize: 50,
    sortBy: "createdAt",
    sortDirection: "asc",
    filters: {
      type: "handover",
      employeeId: "E0001",
      projectId: "PJ0001",
      equipmentId: "CIT0001",
      createdBy: "U0001",
    },
  });
});

test("Acceptă filtrarea fără parametri de paginare", () => {
  const result = validateMovementQuery(
    createParams({
      type: "return",
      equipmentId: "CTB0001",
    }),
  );

  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 25);
  assert.equal(result.filters.type, "return");
  assert.equal(result.filters.equipmentId, "CTB0001");
});

test("Acceptă paginarea fără filtre", () => {
  const result = validateMovementQuery(
    createParams({
      page: "4",
      pageSize: "100",
    }),
  );

  assert.equal(result.page, 4);
  assert.equal(result.pageSize, 100);
  assert.deepEqual(structuredClone(result.filters), {});
});

// ============================================================
// PARAMETRI NECUNOSCUȚI
// ============================================================

test("Respinge parametrii necunoscuți", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ unknownField: "test" })),
    undefined,
  );
});

test("Respinge parametrii necunoscuți combinați cu parametri valizi", () => {
  expectMovementError(
    () =>
      validateMovementQuery(
        createParams({
          page: "1",
          type: "handover",
          unauthorizedField: "test",
        }),
      ),
    undefined,
  );
});

test("Respinge proprietățile interne ale documentului", () => {
  const fields = [
    "_id",
    "__v",
    "operationId",
    "updatedBy",
    "snapshot",
    "items",
    "source",
    "destination",
  ];

  for (const field of fields) {
    expectMovementError(
      () => validateMovementQuery(createParams({ [field]: "test" })),
      undefined,
    );
  }
});

// ============================================================
// PARAMETRI DUPLICAȚI
// ============================================================

const queryFields = [
  "page",
  "pageSize",
  "sortBy",
  "sortDirection",
  "id",
  "type",
  "dateFrom",
  "dateTo",
  "employeeId",
  "stockroomId",
  "projectId",
  "departmentId",
  "locationId",
  "equipmentId",
  "createdBy",
];

// Verificăm individual fiecare parametru acceptat de API.
for (const field of queryFields) {
  test(`Respinge parametrul duplicat ${field}`, () => {
    const params = new URLSearchParams();

    params.append(field, "value1");
    params.append(field, "value2");

    assert.throws(
      () => validateMovementQuery(params),
      (error) => {
        assert.ok(error instanceof MovementError);
        assert.equal(error.status, 400);
        assert.equal(error.field, field);
        assert.match(error.message, /mai multe ori/);

        return true;
      },
    );
  });
}

test("Respinge parametrii duplicați chiar dacă valorile sunt identice", () => {
  const params = new URLSearchParams();

  params.append("page", "1");
  params.append("page", "1");

  expectMovementError(() => validateMovementQuery(params), "page");
});

// ============================================================
// PROPAGAREA ERORILOR DE VALIDARE
// ============================================================

test("Propagă erorile de validare ale paginii", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ page: "-1" })),
    "page",
  );
});

test("Propagă erorile dimensiunii paginii", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ pageSize: "1000" })),
    "pageSize",
  );
});

test("Propagă erorile câmpului de sortare", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ sortBy: "unknown" })),
    "sortBy",
  );
});

test("Propagă erorile direcției de sortare", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ sortDirection: "invalid" })),
    "sortDirection",
  );
});

test("Propagă erorile tipului de mișcare", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ type: "unknown" })),
    "type",
  );
});

test("Propagă erorile identificatorului echipamentului", () => {
  expectMovementError(
    () => validateMovementQuery(createParams({ equipmentId: "XXX0001" })),
    "equipmentId",
  );
});

test("Propagă erorile intervalului calendaristic", () => {
  expectMovementError(
    () =>
      validateMovementQuery(
        createParams({
          dateFrom: "2026-12-31",
          dateTo: "2026-01-01",
        }),
      ),
    "dateTo",
  );
});

// ============================================================
// NORMALIZAREA ȘI INTEGRITATEA DATELOR
// ============================================================

test("Transformă parametrii numerici în numere", () => {
  const result = validateMovementQuery(
    createParams({
      page: "2",
      pageSize: "50",
    }),
  );

  assert.equal(typeof result.page, "number");
  assert.equal(typeof result.pageSize, "number");
});

test("Transformă datele calendaristice în obiecte Date", () => {
  const result = validateMovementQuery(
    createParams({
      dateFrom: "2026-01-01",
      dateTo: "2026-12-31",
    }),
  );

  assert.ok(result.filters.dateFrom instanceof Date);
  assert.ok(result.filters.dateTo instanceof Date);
});

test("Normalizează identificatorii din filtre", () => {
  const result = validateMovementQuery(
    createParams({
      id: "  P0001  ",
      employeeId: "  E0001  ",
      equipmentId: "  CIT0001  ",
    }),
  );

  assert.equal(result.filters.id, "P0001");
  assert.equal(result.filters.employeeId, "E0001");
  assert.equal(result.filters.equipmentId, "CIT0001");
});

test("Separă filtrele de parametrii de paginare", () => {
  const result = validateMovementQuery(
    createParams({
      page: "2",
      pageSize: "50",
      type: "handover",
    }),
  );

  assert.deepEqual(Object.keys(result).sort(), [
    "filters",
    "page",
    "pageSize",
    "sortBy",
    "sortDirection",
  ]);

  assert.deepEqual(Object.keys(result.filters), ["type"]);
});

test("Nu modifică parametrii originali", () => {
  const params = createParams({
    page: "2",
    employeeId: "  E0001  ",
    dateFrom: "2026-01-01",
  });

  const original = params.toString();

  validateMovementQuery(params);

  assert.equal(params.toString(), original);
});
