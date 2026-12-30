import test from "node:test";
import assert from "node:assert/strict";

import { loadEquipmentQueryValidators } from "../helpers/loadEquipmentQueryValidators.mjs";

// Încărcăm validatorul principal și configurația reală.
const {
  validateEquipmentQuery,
  EquipmentQueryError,
  EQUIPMENT_SORT_FIELDS,
  EQUIPMENT_QUERY_LIMITS,
  EQUIPMENT_GLOBAL_SEARCH_CONFIG,
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} = loadEquipmentQueryValidators();

// Simulăm parametrii unei cereri HTTP.
function validate(query = "") {
  return validateEquipmentQuery(new URLSearchParams(query));
}

// Verificăm uniformizarea erorilor de validare.
function expectQueryError(query, field) {
  assert.throws(
    () => validate(query),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.field, field);

      return true;
    },
  );
}

// ============================================================
// VALORI IMPLICITE ȘI PAGINARE
// ============================================================

test("Aplică configurația implicită a inventarului", () => {
  const result = validate();

  assert.equal(result.page, DEFAULT_PAGE);
  assert.equal(result.pageSize, DEFAULT_PAGE_SIZE);
  assert.equal(result.sortBy, "id");
  assert.equal(result.sortDirection, "desc");
  assert.equal(result.search, undefined);
  assert.equal(Object.keys(result.filters).length, 0);
});

test("Acceptă paginarea personalizată", () => {
  const result = validate("page=15&pageSize=100");

  assert.equal(result.page, 15);
  assert.equal(result.pageSize, 100);
});

test("Acceptă ultima pagină a unui inventar de 15000 de articole", () => {
  const result = validate("page=300&pageSize=50");

  assert.equal(result.page, 300);
  assert.equal(result.pageSize, 50);
});

test("Respinge pagina zero", () => {
  expectQueryError("page=0", "page");
});

test("Respinge pagina negativă", () => {
  expectQueryError("page=-1", "page");
});

test("Respinge depășirea dimensiunii maxime", () => {
  expectQueryError(`pageSize=${MAX_PAGE_SIZE + 1}`, "pageSize");
});

test("Respinge dimensiunea nenumerică a paginii", () => {
  expectQueryError("pageSize=abc", "pageSize");
});

test("Respinge depășirea limitei numerice pentru skip", () => {
  expectQueryError(`page=${Number.MAX_SAFE_INTEGER}&pageSize=50`, "page");
});

// ============================================================
// SORTAREA ECHIPAMENTELOR
// ============================================================

for (const field of EQUIPMENT_SORT_FIELDS) {
  test(`Acceptă sortarea inventarului după ${field}`, () => {
    const result = validate(`sortBy=${field}`);

    assert.equal(result.sortBy, field);
  });
}

test("Acceptă sortarea ascendentă", () => {
  const result = validate("sortBy=model&sortDirection=asc");

  assert.equal(result.sortBy, "model");
  assert.equal(result.sortDirection, "asc");
});

test("Acceptă sortarea descendentă", () => {
  const result = validate("sortBy=series&sortDirection=desc");

  assert.equal(result.sortBy, "series");
  assert.equal(result.sortDirection, "desc");
});

test("Respinge sortarea după un câmp necunoscut", () => {
  expectQueryError("sortBy=unknown", "sortBy");
});

test("Respinge sortarea după identificatorul intern MongoDB", () => {
  expectQueryError("sortBy=_id", "sortBy");
});

test("Respinge sortarea după istoricul echipamentului", () => {
  expectQueryError("sortBy=stockHistory", "sortBy");
});

test("Respinge direcția de sortare invalidă", () => {
  expectQueryError("sortDirection=invalid", "sortDirection");
});

// ============================================================
// CĂUTAREA GLOBALĂ
// ============================================================

test("Acceptă o căutare globală validă", () => {
  const result = validate("search=Lenovo");

  assert.equal(result.search, "Lenovo");
});

test("Normalizează spațiile exterioare ale căutării", () => {
  const result = validate({
    search: "   Laptop Test   ",
  });

  assert.equal(result.search, "Laptop Test");
});

test("Păstrează diacriticele în căutarea globală", () => {
  const result = validate({
    search: "Stație de lucru",
  });

  assert.equal(result.search, "Stație de lucru");
});

test("Ignoră căutarea goală", () => {
  assert.equal(validate("search=").search, undefined);
});

test("Ignoră căutarea formată exclusiv din spații", () => {
  const result = validate({ search: "   " });

  assert.equal(result.search, undefined);
});

test("Ignoră căutările sub lungimea minimă", () => {
  const search = "A".repeat(EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH - 1);

  const result = validate({ search });

  assert.equal(result.search, undefined);
});

test("Acceptă lungimea minimă configurată", () => {
  const search = "A".repeat(EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH);

  const result = validate({ search });

  assert.equal(result.search, search);
});

test("Verifică lungimea minimă după eliminarea spațiilor", () => {
  const result = validate({
    search: "   A   ",
  });

  assert.equal(result.search, undefined);
});

test("Păstrează expresia integrală de căutare", () => {
  const result = validate({
    search: "Lenovo V15 G4",
  });

  assert.equal(result.search, "Lenovo V15 G4");
});

test("Păstrează filtrele active când căutarea este prea scurtă", () => {
  const result = validate({
    search: "A",
    type: "Laptop",
    stockStatus: "Disponibil",
  });

  assert.equal(result.search, undefined);
  assert.equal(result.filters.type, "Laptop");
  assert.equal(result.filters.stockStatus, "Disponibil");
});

test("Acceptă lungimea maximă a căutării", () => {
  const search = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_SEARCH_LENGTH);

  assert.equal(validate({ search }).search, search);
});

test("Respinge depășirea lungimii maxime a căutării", () => {
  const search = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_SEARCH_LENGTH + 1);

  expectQueryError({ search }, "search");
});

test("Respinge parametrul search duplicat", () => {
  expectQueryError("search=Test&search=Test2", "search");
});

// ============================================================
// INTEGRAREA FILTRELOR
// ============================================================

test("Combină paginarea, sortarea, căutarea și filtrele", () => {
  const result = validate({
    page: "3",
    pageSize: "100",
    sortBy: "model",
    sortDirection: "asc",
    search: "Laptop",
    type: "Laptop",
    stockStatus: "Disponibil",
    stockroomId: "G001",
  });

  assert.equal(result.page, 3);
  assert.equal(result.pageSize, 100);
  assert.equal(result.sortBy, "model");
  assert.equal(result.sortDirection, "asc");
  assert.equal(result.search, "Laptop");

  assert.deepEqual(
    { ...result.filters },
    {
      type: "Laptop",
      stockStatus: "Disponibil",
      stockroomId: "G001",
    },
  );
});

test("Acceptă filtrarea echipamentelor pierdute", () => {
  const result = validate({
    stockStatus: "Pierdut",
    assignmentMode: "mobile",
  });

  assert.equal(result.filters.stockStatus, "Pierdut");
  assert.equal(result.filters.assignmentMode, "mobile");
});

test("Acceptă filtrarea echipamentelor neclasificate", () => {
  const result = validate("stockStatus=Neclasificat");

  assert.equal(result.filters.stockStatus, "Neclasificat");
});

test("Propagă eroarea unui status invalid", () => {
  expectQueryError("stockStatus=Invalid", "stockStatus");
});

test("Propagă eroarea unui mod de alocare invalid", () => {
  expectQueryError("assignmentMode=invalid", "assignmentMode");
});

test("Propagă eroarea unui filtru duplicat", () => {
  expectQueryError("model=Test&model=Test2", "model");
});

test("Respinge întreaga interogare dacă un filtru este invalid", () => {
  expectQueryError(
    "page=2&pageSize=50&model=Test&stockStatus=Invalid",
    "stockStatus",
  );
});

// ============================================================
// PARAMETRI NECUNOSCUȚI ȘI DUPLICAȚI
// ============================================================

for (const field of [
  "unknown",
  "_id",
  "logs",
  "stockHistory",
  "createdBy",
  "updatedBy",
  "pvRef",
  "notes",
  "limit",
  "skip",
]) {
  test(`Respinge parametrul neacceptat ${field}`, () => {
    expectQueryError({ [field]: "test" }, field);
  });
}

test("Respinge parametrul page duplicat", () => {
  expectQueryError("page=1&page=2", "page");
});

test("Respinge parametrul pageSize duplicat", () => {
  expectQueryError("pageSize=25&pageSize=50", "pageSize");
});

test("Respinge parametrul sortBy duplicat", () => {
  expectQueryError("sortBy=id&sortBy=model", "sortBy");
});

test("Respinge parametrul sortDirection duplicat", () => {
  expectQueryError("sortDirection=asc&sortDirection=desc", "sortDirection");
});

// ============================================================
// FILTRE ELIMINATE DIN INVENTAR
// ============================================================

for (const field of ["locationId", "locationName"]) {
  test(`Respinge filtrul de locație ${field}`, () => {
    expectQueryError(`${field}=Test`, field);
  });
}

test("Respinge sortarea după locație", () => {
  expectQueryError("sortBy=locationName", "sortBy");
});
