import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

const { buildEquipmentStatistics } = loadModule(
  "src/features/equipment/server/utils/buildEquipmentStatistics.ts",
);

const groups = ["sisteme", "tablete", "telefoane"];

// ============================================================
// INIȚIALIZAREA STATISTICILOR
// ============================================================

test("Inițializează totalul general cu zero", () => {
  const result = buildEquipmentStatistics([], groups);

  assert.equal(result.total, 0);
});

test("Inițializează toate statusurile cu zero", () => {
  const result = buildEquipmentStatistics([], groups);

  assert.deepEqual(structuredClone(result.statuses), {
    Disponibil: 0,
    Atribuit: 0,
    Defect: 0,
    "În service": 0,
    "De casat": 0,
    Pierdut: 0,
    Casat: 0,
    Neclasificat: 0,
  });
});

test("Inițializează inclusiv grupurile fără echipamente", () => {
  const result = buildEquipmentStatistics([], groups);

  for (const group of groups) {
    assert.equal(result.groups[group].total, 0);
  }
});

test("Fiecare grup primește contoare independente", () => {
  const result = buildEquipmentStatistics([], groups);

  assert.notEqual(
    result.groups.sisteme.statuses,
    result.groups.tablete.statuses,
  );
});

// ============================================================
// CALCULAREA TOTALURILOR
// ============================================================

const records = [
  { group: "sisteme", status: "Disponibil", count: 100 },
  { group: "sisteme", status: "Atribuit", count: 200 },
  { group: "tablete", status: "Disponibil", count: 30 },
  { group: "tablete", status: "Defect", count: 10 },
  { group: "telefoane", status: "Pierdut", count: 5 },
];

test("Calculează totalul general", () => {
  const result = buildEquipmentStatistics(records, groups);

  assert.equal(result.total, 345);
});

test("Calculează totalurile după status", () => {
  const result = buildEquipmentStatistics(records, groups);

  assert.equal(result.statuses.Disponibil, 130);
  assert.equal(result.statuses.Atribuit, 200);
  assert.equal(result.statuses.Defect, 10);
  assert.equal(result.statuses.Pierdut, 5);
});

test("Calculează totalurile după categorie", () => {
  const result = buildEquipmentStatistics(records, groups);

  assert.equal(result.groups.sisteme.total, 300);
  assert.equal(result.groups.tablete.total, 40);
  assert.equal(result.groups.telefoane.total, 5);
});

test("Calculează distribuția statusurilor din fiecare categorie", () => {
  const result = buildEquipmentStatistics(records, groups);

  assert.equal(result.groups.sisteme.statuses.Disponibil, 100);
  assert.equal(result.groups.tablete.statuses.Disponibil, 30);
  assert.equal(result.groups.telefoane.statuses.Pierdut, 5);
  assert.equal(result.groups.tablete.statuses.Casat, 0);
});

test("Totalul general corespunde sumei statusurilor", () => {
  const result = buildEquipmentStatistics(records, groups);

  const total = Object.values(result.statuses).reduce(
    (sum, count) => sum + count,
    0,
  );

  assert.equal(result.total, total);
});

test("Acumulează înregistrările cu aceeași categorie și status", () => {
  const result = buildEquipmentStatistics(
    [
      { group: "sisteme", status: "Defect", count: 5 },
      { group: "sisteme", status: "Defect", count: 10 },
    ],
    groups,
  );

  assert.equal(result.total, 15);
  assert.equal(result.groups.sisteme.statuses.Defect, 15);
});

// ============================================================
// CATEGORII ȘI PERMISIUNI
// ============================================================

test("Include grupurile null exclusiv în totalurile generale", () => {
  const result = buildEquipmentStatistics(
    [{ group: null, status: "Neclasificat", count: 10 }],
    groups,
  );

  assert.equal(result.total, 10);
  assert.equal(result.statuses.Neclasificat, 10);
  assert.equal(result.groups.sisteme.total, 0);
  assert.equal(Object.hasOwn(result.groups, "null"), false);
});

test("Exclude grupurile neautorizate", () => {
  const result = buildEquipmentStatistics(records, ["tablete"]);

  assert.equal(result.total, 40);
  assert.equal(result.groups.tablete.total, 40);
  assert.equal(Object.hasOwn(result.groups, "sisteme"), false);
  assert.equal(Object.hasOwn(result.groups, "telefoane"), false);
});

test("Ignoră grupurile necunoscute", () => {
  const result = buildEquipmentStatistics(
    [{ group: "unknown", status: "Disponibil", count: 50 }],
    groups,
  );

  assert.equal(result.total, 0);
});

test("Ignoră statusurile necunoscute", () => {
  const result = buildEquipmentStatistics(
    [{ group: "sisteme", status: "Unknown", count: 50 }],
    groups,
  );

  assert.equal(result.total, 0);
});

// ============================================================
// VALORI NUMERICE INVALIDE
// ============================================================

for (const count of [-1, 0, 1.5, NaN, Infinity, "100", null, undefined]) {
  test(`Ignoră contorul invalid ${String(count)}`, () => {
    const result = buildEquipmentStatistics(
      [{ group: "sisteme", status: "Disponibil", count }],
      groups,
    );

    assert.equal(result.total, 0);
  });
}

// ============================================================
// INVENTAR DE DIMENSIUNI MARI
// ============================================================

test("Calculează statisticile pentru 15000 de echipamente", () => {
  const result = buildEquipmentStatistics(
    [
      { group: "sisteme", status: "Disponibil", count: 5000 },
      { group: "sisteme", status: "Atribuit", count: 6000 },
      { group: "tablete", status: "Atribuit", count: 3000 },
      { group: "telefoane", status: "Defect", count: 1000 },
    ],
    groups,
  );

  assert.equal(result.total, 15000);
  assert.equal(result.statuses.Atribuit, 9000);
  assert.equal(result.groups.sisteme.total, 11000);
  assert.equal(result.groups.tablete.total, 3000);
  assert.equal(result.groups.telefoane.total, 1000);
});
