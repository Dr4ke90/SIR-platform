import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm configurația reală a căutării globale.
const searchConstants = loadModule(
  "src/features/equipment/constants/equipmentSearch.constants.ts",
);

// Încărcăm utilitarul pentru neutralizarea expresiilor regulate.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");

// Încărcăm constructorul filtrului cu dependențele reale.
const { buildEquipmentGlobalSearchFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentGlobalSearchFilter.ts",
  {
    "@/features/equipment/constants/equipmentSearch.constants": searchConstants,

    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

const { EQUIPMENT_GLOBAL_SEARCH_FIELDS, EQUIPMENT_GLOBAL_SEARCH_CONFIG } =
  searchConstants;

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(search) {
  return structuredClone(buildEquipmentGlobalSearchFilter(search));
}

// ============================================================
// CĂUTĂRI INACTIVE
// ============================================================

test("Returnează un filtru gol în lipsa căutării", () => {
  assert.deepEqual(buildFilter(), {});
});

for (const value of ["", "   ", "\t\n"]) {
  test(`Ignoră căutarea goală ${JSON.stringify(value)}`, () => {
    assert.deepEqual(buildFilter(value), {});
  });
}

test("Ignoră căutările sub lungimea minimă", () => {
  const value = "A".repeat(EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH - 1);

  assert.deepEqual(buildFilter(value), {});
});

test("Verifică lungimea minimă după eliminarea spațiilor", () => {
  assert.deepEqual(buildFilter("  A  "), {});
});

test("Acceptă lungimea minimă configurată", () => {
  const value = "A".repeat(EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH);

  const result = buildFilter(value);

  assert.ok(Array.isArray(result.$or));
});

// ============================================================
// CONSTRUIREA INTEROGĂRII
// ============================================================

test("Utilizează operatorul $or pentru căutarea globală", () => {
  const result = buildFilter("Lenovo");

  assert.deepEqual(Object.keys(result), ["$or"]);
});

test("Generează o condiție pentru fiecare proprietate configurată", () => {
  const result = buildFilter("Lenovo");

  assert.equal(result.$or.length, EQUIPMENT_GLOBAL_SEARCH_FIELDS.length);
});

// Verificăm individual proprietățile incluse în căutarea globală.
for (const field of EQUIPMENT_GLOBAL_SEARCH_FIELDS) {
  test(`Construiește căutarea pentru proprietatea ${field}`, () => {
    const result = buildFilter("Test");

    const condition = result.$or.find((entry) => Object.hasOwn(entry, field));

    assert.deepEqual(condition, {
      [field]: {
        $regex: "Test",
        $options: "i",
      },
    });
  });
}

// ============================================================
// NORMALIZAREA CĂUTĂRII
// ============================================================

test("Elimină spațiile exterioare", () => {
  const result = buildFilter("  Lenovo  ");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$regex, "Lenovo");
  }
});

test("Păstrează expresia integrală cu mai multe cuvinte", () => {
  const result = buildFilter("Lenovo V15 G4");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$regex, "Lenovo V15 G4");
  }
});

test("Păstrează diacriticele românești", () => {
  const result = buildFilter("Rețea");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$regex, "Rețea");
  }
});

test("Permite căutarea fără diferențierea majusculelor", () => {
  const result = buildFilter("lenovo");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$options, "i");
  }
});

// ============================================================
// CARACTERE SPECIALE
// ============================================================

test("Neutralizează caracterele speciale în toate condițiile", () => {
  const result = buildFilter("Laptop (15.6)+");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$regex, "Laptop \\(15\\.6\\)\\+");
  }
});

test("Interpretează literalmente expresia .*", () => {
  const result = buildFilter(".*");

  for (const condition of result.$or) {
    const expression = Object.values(condition)[0];

    assert.equal(expression.$regex, "\\.\\*");
  }
});

// ============================================================
// EXCLUDEREA PROPRIETĂȚILOR NEDORITE
// ============================================================

const excludedFields = [
  "notes",
  "logs",
  "stockHistory",
  "stockStatus",
  "assignmentMode",
  "createdBy",
  "updatedBy",
  "price",
];

// Verificăm că proprietățile excluse nu ajung în interogare.
for (const field of excludedFields) {
  test(`Exclude proprietatea ${field} din căutarea globală`, () => {
    const result = buildFilter("Test");

    const exists = result.$or.some((condition) =>
      Object.hasOwn(condition, field),
    );

    assert.equal(exists, false);
  });
}

// ============================================================
// INTEGRITATEA CONFIGURAȚIEI
// ============================================================

test("Configurația nu conține proprietăți duplicate", () => {
  const uniqueFields = new Set(EQUIPMENT_GLOBAL_SEARCH_FIELDS);

  assert.equal(uniqueFields.size, EQUIPMENT_GLOBAL_SEARCH_FIELDS.length);
});

test("Configurația include toate proprietățile tehnice necesare", () => {
  const requiredFields = [
    "id",
    "type",
    "category",
    "model",
    "series",
    "config",
    "imei",
    "simSn",
    "simNo",
  ];

  assert.deepEqual(
    [...EQUIPMENT_GLOBAL_SEARCH_FIELDS].sort(),
    requiredFields.sort(),
  );
});

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildEquipmentGlobalSearchFilter("Test");
  const second = buildEquipmentGlobalSearchFilter("Test");

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.$or, second.$or);
});
