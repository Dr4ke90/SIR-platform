import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția reală de normalizare a identificatorilor.
const { normalizeLegacyEquipmentId } = loadModule(
  "scripts/migrations/legacy-movements/utils/normalizeLegacyEquipmentId.ts",
);

// Încărcăm normalizarea listelor cu dependența necesară.
const { normalizeLegacyEquipmentList } = loadModule(
  "scripts/migrations/legacy-movements/utils/normalizeLegacyEquipmentList.ts",
  {
    "./normalizeLegacyEquipmentId": {
      normalizeLegacyEquipmentId,
    },
  },
);

// ============================================================
// NORMALIZAREA LISTELOR VALIDE
// ============================================================

test("Păstrează identificatorii deja normalizați", () => {
  const result = normalizeLegacyEquipmentList("P0001", ["CIT0001", "CIT0002"]);

  assert.deepEqual([...result], ["CIT0001", "CIT0002"]);
});

test("Normalizează identificatorii istorici", () => {
  const result = normalizeLegacyEquipmentList("P0001", [
    "CIT003",
    "CIT00700",
    "CIT00192",
  ]);

  assert.deepEqual([...result], ["CIT0003", "CIT0700", "CIT0192"]);
});

test("Acceptă echipamente cu prefixe diferite", () => {
  const result = normalizeLegacyEquipmentList("P0001", [
    "CIT001",
    "CTB002",
    "CTM003",
  ]);

  assert.deepEqual([...result], ["CIT0001", "CTB0002", "CTM0003"]);
});

test("Păstrează ordinea originală a echipamentelor", () => {
  const result = normalizeLegacyEquipmentList("P0001", [
    "CIT005",
    "CIT001",
    "CIT003",
  ]);

  assert.deepEqual([...result], ["CIT0005", "CIT0001", "CIT0003"]);
});

test("Nu modifică lista originală", () => {
  const original = Object.freeze(["CIT003", "CIT00700"]);

  normalizeLegacyEquipmentList("P0001", original);

  assert.deepEqual(original, ["CIT003", "CIT00700"]);
});

// ============================================================
// LISTE INVALIDE
// ============================================================

for (const value of [null, undefined, {}, true, 123, "CIT0001"]) {
  test(`Respinge lista invalidă ${JSON.stringify(value)}`, () => {
    assert.throws(
      () => normalizeLegacyEquipmentList("P0001", value),
      /Lista echipamentelor este invalidă/,
    );
  });
}

test("Respinge o listă goală", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("P0001", []),
    /nu conține echipamente/,
  );
});

test("Respinge lista dacă un identificator este invalid", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("P0001", ["CIT0001", "INVALID"]),
    /Format invalid/,
  );
});

// ============================================================
// DETECTAREA DUPLICATELOR
// ============================================================

test("Respinge identificatorii duplicați", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("P0001", ["CIT0001", "CIT0001"]),
    /echipamente duplicate/,
  );
});

test("Respinge duplicatele rezultate după normalizare", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("P0001", ["CIT001", "CIT0001"]),
    /echipamente duplicate/,
  );
});

test("Respinge duplicatele rezultate după eliminarea spațiilor", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("P0001", ["CIT0001", " CIT0001 "]),
    /echipamente duplicate/,
  );
});

// ============================================================
// EXCEPȚIA ISTORICĂ R0088
// ============================================================

test("Elimină duplicatul confirmat din R0088", () => {
  const result = normalizeLegacyEquipmentList(
    "R0088",
    ["CIT0001", "CIT0001"],
    "CIT0001",
  );

  assert.deepEqual([...result], ["CIT0001"]);
});

test("Respinge duplicatul din R0088 fără confirmare", () => {
  assert.throws(
    () => normalizeLegacyEquipmentList("R0088", ["CIT0001", "CIT0001"]),
    /echipamente duplicate/,
  );
});

test("Respinge confirmarea unui alt echipament", () => {
  assert.throws(
    () =>
      normalizeLegacyEquipmentList("R0088", ["CIT0001", "CIT0001"], "CIT0002"),
    /echipamente duplicate/,
  );
});

test("Respinge excepția pentru un alt proces-verbal", () => {
  assert.throws(
    () =>
      normalizeLegacyEquipmentList("R0089", ["CIT0001", "CIT0001"], "CIT0001"),
    /echipamente duplicate/,
  );
});

test("Respinge trei poziții identice în R0088", () => {
  assert.throws(
    () =>
      normalizeLegacyEquipmentList(
        "R0088",
        ["CIT0001", "CIT0001", "CIT0001"],
        "CIT0001",
      ),
    /echipamente duplicate/,
  );
});

test("Respinge duplicatele rezultate doar după normalizare în R0088", () => {
  assert.throws(
    () =>
      normalizeLegacyEquipmentList("R0088", ["CIT001", "CIT0001"], "CIT0001"),
    /echipamente duplicate/,
  );
});
