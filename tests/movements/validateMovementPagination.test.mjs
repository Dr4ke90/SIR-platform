import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementValidators } from "../helpers/loadMovementValidators.mjs";

const { MovementError, validateMovementPagination } = loadMovementValidators();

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
// VALORI IMPLICITE
// ============================================================

test("Returnează configurația implicită fără parametri", () => {
  const result = validateMovementPagination(createParams());

  assert.deepEqual(structuredClone(result), {
    page: 1,
    pageSize: 25,
    sortBy: "date",
    sortDirection: "desc",
  });
});

test("Păstrează valorile implicite pentru parametrii nespecificați", () => {
  const result = validateMovementPagination(createParams({ page: "3" }));

  assert.equal(result.page, 3);
  assert.equal(result.pageSize, 25);
  assert.equal(result.sortBy, "date");
  assert.equal(result.sortDirection, "desc");
});

// ============================================================
// VALIDAREA PAGINII
// ============================================================

test("Acceptă un număr de pagină valid", () => {
  const result = validateMovementPagination(createParams({ page: "15" }));

  assert.equal(result.page, 15);
  assert.equal(typeof result.page, "number");
});

test("Respinge pagina zero", () => {
  expectMovementError(
    () => validateMovementPagination(createParams({ page: "0" })),
    "page",
  );
});

test("Respinge paginile negative", () => {
  expectMovementError(
    () => validateMovementPagination(createParams({ page: "-1" })),
    "page",
  );
});

test("Respinge paginile cu valori zecimale", () => {
  expectMovementError(
    () => validateMovementPagination(createParams({ page: "1.5" })),
    "page",
  );
});

test("Respinge valorile nenumerice ale paginii", () => {
  const invalidValues = [
    "",
    " ",
    "abc",
    "null",
    "undefined",
    "NaN",
    "Infinity",
    "1e3",
    "0x10",
    "01",
    "+1",
    "1abc",
  ];

  for (const page of invalidValues) {
    expectMovementError(
      () => validateMovementPagination(createParams({ page })),
      "page",
    );
  }
});

test("Respinge paginile care depășesc limita numerică JavaScript", () => {
  expectMovementError(
    () =>
      validateMovementPagination(
        createParams({
          page: String(Number.MAX_SAFE_INTEGER + 1),
        }),
      ),
    "page",
  );
});

test("Respinge combinațiile care generează un skip nesigur", () => {
  expectMovementError(
    () =>
      validateMovementPagination(
        createParams({
          page: String(Number.MAX_SAFE_INTEGER),
          pageSize: "100",
        }),
      ),
    "page",
  );
});

// ============================================================
// VALIDAREA DIMENSIUNII PAGINII
// ============================================================

test("Acceptă dimensiunea minimă a paginii", () => {
  const result = validateMovementPagination(createParams({ pageSize: "1" }));

  assert.equal(result.pageSize, 1);
});

test("Acceptă dimensiunea maximă a paginii", () => {
  const result = validateMovementPagination(createParams({ pageSize: "100" }));

  assert.equal(result.pageSize, 100);
});

test("Acceptă dimensiunile uzuale ale paginii", () => {
  for (const pageSize of [10, 25, 50, 100]) {
    const result = validateMovementPagination(
      createParams({ pageSize: String(pageSize) }),
    );

    assert.equal(result.pageSize, pageSize);
    assert.equal(typeof result.pageSize, "number");
  }
});

test("Respinge dimensiunile care depășesc limita configurată", () => {
  for (const pageSize of ["101", "500", "1000", "999999"]) {
    expectMovementError(
      () => validateMovementPagination(createParams({ pageSize })),
      "pageSize",
    );
  }
});

test("Respinge dimensiunile invalide ale paginii", () => {
  const invalidValues = ["0", "-1", "1.5", "", "abc", "Infinity", "1e2", "025"];

  for (const pageSize of invalidValues) {
    expectMovementError(
      () => validateMovementPagination(createParams({ pageSize })),
      "pageSize",
    );
  }
});

// ============================================================
// VALIDAREA CÂMPULUI DE SORTARE
// ============================================================

for (const sortBy of ["id", "date", "createdAt"]) {
  test(`Acceptă sortarea după ${sortBy}`, () => {
    const result = validateMovementPagination(createParams({ sortBy }));

    assert.equal(result.sortBy, sortBy);
  });
}

test("Respinge câmpurile de sortare nepermise", () => {
  const invalidFields = [
    "",
    "_id",
    "updatedAt",
    "createdBy",
    "operationId",
    "items",
    "source",
    "destination",
    "unknown",
    "__proto__",
    "constructor",
  ];

  for (const sortBy of invalidFields) {
    expectMovementError(
      () => validateMovementPagination(createParams({ sortBy })),
      "sortBy",
    );
  }
});

// ============================================================
// VALIDAREA DIRECȚIEI DE SORTARE
// ============================================================

for (const sortDirection of ["asc", "desc"]) {
  test(`Acceptă direcția de sortare ${sortDirection}`, () => {
    const result = validateMovementPagination(createParams({ sortDirection }));

    assert.equal(result.sortDirection, sortDirection);
  });
}

test("Respinge direcțiile de sortare invalide", () => {
  const invalidDirections = [
    "",
    "ASC",
    "DESC",
    "ascending",
    "descending",
    "1",
    "-1",
    "unknown",
  ];

  for (const sortDirection of invalidDirections) {
    expectMovementError(
      () => validateMovementPagination(createParams({ sortDirection })),
      "sortDirection",
    );
  }
});

// ============================================================
// COMBINAREA PARAMETRILOR
// ============================================================

test("Acceptă o configurație completă de paginare și sortare", () => {
  const result = validateMovementPagination(
    createParams({
      page: "5",
      pageSize: "50",
      sortBy: "createdAt",
      sortDirection: "asc",
    }),
  );

  assert.deepEqual(structuredClone(result), {
    page: 5,
    pageSize: 50,
    sortBy: "createdAt",
    sortDirection: "asc",
  });
});

test("Nu modifică parametrii originali", () => {
  const params = createParams({
    page: "3",
    pageSize: "50",
    sortBy: "id",
    sortDirection: "asc",
  });

  const original = params.toString();

  validateMovementPagination(params);

  assert.equal(params.toString(), original);
});

test("Exclude filtrele de căutare din rezultatul paginării", () => {
  const result = validateMovementPagination(
    createParams({
      page: "2",
      type: "handover",
      employeeId: "E0001",
      equipmentId: "CIT0001",
    }),
  );

  assert.deepEqual(Object.keys(result).sort(), [
    "page",
    "pageSize",
    "sortBy",
    "sortDirection",
  ]);
});
