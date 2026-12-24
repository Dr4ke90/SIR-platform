import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm configurația reală de paginare.
const paginationConstants = loadModule(
  "src/shared/constants/pagination.constants.ts",
);

// Încărcăm validatorul împreună cu dependențele sale.
const { validatePagination, PaginationError } = loadModule(
  "src/shared/server/validators/validatePagination.ts",
  {
    "@/shared/constants/pagination.constants": paginationConstants,
  },
);

const { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } = paginationConstants;

// Configurație sintetică utilizată exclusiv pentru teste.
const config = {
  sortFields: ["id", "model", "series"],
  defaultSortField: "id",
  defaultSortDirection: "desc",
};

// Construim parametrii unei cereri simulate.
function validate(query = "") {
  return validatePagination(new URLSearchParams(query), config);
}

// Verificăm tipul erorii, codul HTTP și câmpul invalid.
function expectPaginationError(query, field) {
  assert.throws(
    () => validate(query),
    (error) => {
      assert.ok(error instanceof PaginationError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.field, field);

      return true;
    },
  );
}

// ============================================================
// VALORI IMPLICITE
// ============================================================

test("Aplică valorile implicite când parametrii lipsesc", () => {
  const result = validate();

  assert.equal(result.page, DEFAULT_PAGE);
  assert.equal(result.pageSize, DEFAULT_PAGE_SIZE);
  assert.equal(result.sortBy, "id");
  assert.equal(result.sortDirection, "desc");
});

test("Păstrează dimensiunea implicită când este specificată doar pagina", () => {
  const result = validate("page=3");

  assert.equal(result.page, 3);
  assert.equal(result.pageSize, DEFAULT_PAGE_SIZE);
});

// ============================================================
// NUMĂRUL PAGINII
// ============================================================

test("Acceptă un număr pozitiv de pagină", () => {
  assert.equal(validate("page=25").page, 25);
});

test("Acceptă prima pagină", () => {
  assert.equal(validate("page=1").page, 1);
});

for (const value of [
  "0",
  "-1",
  "1.5",
  "abc",
  "",
  "01",
  "1e3",
  " 5 ",
  "Infinity",
  "NaN",
  "9007199254740992",
]) {
  test(`Respinge numărul de pagină invalid "${value}"`, () => {
    expectPaginationError(`page=${encodeURIComponent(value)}`, "page");
  });
}

test("Respinge depășirea limitei numerice pentru skip", () => {
  expectPaginationError(`page=${Number.MAX_SAFE_INTEGER}&pageSize=50`, "page");
});

// ============================================================
// DIMENSIUNEA PAGINII
// ============================================================

test("Acceptă dimensiunea minimă a paginii", () => {
  assert.equal(validate("pageSize=1").pageSize, 1);
});

test("Acceptă dimensiunea maximă a paginii", () => {
  const result = validate(`pageSize=${MAX_PAGE_SIZE}`);

  assert.equal(result.pageSize, MAX_PAGE_SIZE);
});

test("Respinge depășirea dimensiunii maxime", () => {
  expectPaginationError(`pageSize=${MAX_PAGE_SIZE + 1}`, "pageSize");
});

test("Respinge solicitarea a 15000 de articole simultan", () => {
  expectPaginationError("pageSize=15000", "pageSize");
});

for (const value of ["0", "-5", "2.5", "abc", "", "1e2"]) {
  test(`Respinge dimensiunea invalidă "${value}"`, () => {
    expectPaginationError(`pageSize=${value}`, "pageSize");
  });
}

// ============================================================
// SORTARE
// ============================================================

for (const field of config.sortFields) {
  test(`Permite sortarea după ${field}`, () => {
    const result = validate(`sortBy=${field}`);

    assert.equal(result.sortBy, field);
  });
}

test("Acceptă sortarea ascendentă", () => {
  assert.equal(validate("sortDirection=asc").sortDirection, "asc");
});

test("Acceptă sortarea descendentă", () => {
  assert.equal(validate("sortDirection=desc").sortDirection, "desc");
});

test("Respinge un câmp de sortare necunoscut", () => {
  expectPaginationError("sortBy=unknown", "sortBy");
});

test("Respinge un câmp de sortare gol", () => {
  expectPaginationError("sortBy=", "sortBy");
});

test("Respinge o direcție de sortare invalidă", () => {
  expectPaginationError("sortDirection=random", "sortDirection");
});

test("Respinge o direcție de sortare goală", () => {
  expectPaginationError("sortDirection=", "sortDirection");
});

// ============================================================
// PARAMETRI DUPLICAȚI
// ============================================================

test("Respinge parametrul page duplicat", () => {
  expectPaginationError("page=1&page=2", "page");
});

test("Respinge parametrul pageSize duplicat", () => {
  expectPaginationError("pageSize=25&pageSize=50", "pageSize");
});

test("Respinge parametrul sortBy duplicat", () => {
  expectPaginationError("sortBy=id&sortBy=model", "sortBy");
});

test("Respinge parametrul sortDirection duplicat", () => {
  expectPaginationError(
    "sortDirection=asc&sortDirection=desc",
    "sortDirection",
  );
});

// ============================================================
// CONFIGURAȚII PERSONALIZATE
// ============================================================

test("Acceptă o configurație de sortare specifică altui modul", () => {
  const result = validatePagination(new URLSearchParams(), {
    sortFields: ["name", "createdAt"],
    defaultSortField: "name",
    defaultSortDirection: "asc",
  });

  assert.equal(result.sortBy, "name");
  assert.equal(result.sortDirection, "asc");
});

test("Validează simultan toți parametrii corecți", () => {
  const result = validate(
    "page=10&pageSize=100&sortBy=model&sortDirection=asc",
  );

  assert.equal(result.page, 10);
  assert.equal(result.pageSize, 100);
  assert.equal(result.sortBy, "model");
  assert.equal(result.sortDirection, "asc");
});

test("Permite existența filtrelor specifice modulului", () => {
  const result = validate("page=2&search=test&type=Laptop");

  assert.equal(result.page, 2);
  assert.equal(result.pageSize, DEFAULT_PAGE_SIZE);
});
