import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

const { normalizeLegacyEquipmentId } = loadModule(
  "scripts/migrations/legacy-movements/utils/normalizeLegacyEquipmentId.ts",
);

// ============================================================
// NORMALIZAREA IDENTIFICATORILOR VALIZI
// ============================================================

const validCases = [
  ["CIT0001", "CIT0001"],
  ["CIT003", "CIT0003"],
  ["CIT008", "CIT0008"],
  ["CIT00700", "CIT0700"],
  ["CIT00192", "CIT0192"],
  ["CIT000001", "CIT0001"],
  ["CIT1", "CIT0001"],
  ["CIT9999", "CIT9999"],
  ["CTB0123", "CTB0123"],
  ["CTM0001", "CTM0001"],
  ["cit0123", "CIT0123"],
  ["  CIT0123  ", "CIT0123"],
];

for (const [input, expected] of validCases) {
  test(`Normalizează ${input} în ${expected}`, () => {
    assert.equal(normalizeLegacyEquipmentId(input), expected);
  });
}

// ============================================================
// IDENTIFICATORI CU FORMAT INVALID
// ============================================================

const invalidFormats = [
  "",
  "   ",
  "CIT",
  "1234",
  "CI1234",
  "CITT1234",
  "CIT-001",
  "CIT 001",
  "CIT12A3",
  "CIT1.5",
];

for (const value of invalidFormats) {
  test(`Respinge formatul invalid "${value}"`, () => {
    assert.throws(() => normalizeLegacyEquipmentId(value), /Format invalid/);
  });
}

// ============================================================
// NUMERE DE INVENTAR INVALIDE
// ============================================================

const invalidNumbers = [
  "CIT0",
  "CIT0000",
  "CIT00000",
  "CIT10000",
  "CIT12345",
  "CIT00012345",
];

for (const value of invalidNumbers) {
  test(`Respinge numărul de inventar ${value}`, () => {
    assert.throws(
      () => normalizeLegacyEquipmentId(value),
      /Număr de inventar invalid/,
    );
  });
}

// ============================================================
// TIPURI DE DATE INVALIDE
// ============================================================

const invalidTypes = [null, undefined, 123, true, false, {}, []];

for (const value of invalidTypes) {
  test(`Respinge valoarea ${JSON.stringify(value)}`, () => {
    assert.throws(
      () => normalizeLegacyEquipmentId(value),
      /Identificatorul echipamentului este invalid/,
    );
  });
}

// ============================================================
// IDEMPOTENȚA NORMALIZĂRII
// ============================================================

test("Normalizarea repetată păstrează același identificator", () => {
  const first = normalizeLegacyEquipmentId("CIT00700");
  const second = normalizeLegacyEquipmentId(first);

  assert.equal(first, second);
});
