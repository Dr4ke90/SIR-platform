import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm utilitarul real într-un context izolat.
const { mergeEntityIds } = loadModule("src/shared/utils/mergeEntityIds.ts");

// ============================================================
// SURSE GOALE
// ============================================================

test("Returnează o listă goală în lipsa surselor", () => {
  assert.deepEqual([...mergeEntityIds()], []);
});

test("Returnează o listă goală pentru o sursă goală", () => {
  assert.deepEqual([...mergeEntityIds([])], []);
});

test("Acceptă mai multe surse goale", () => {
  assert.deepEqual([...mergeEntityIds([], [], [])], []);
});

// ============================================================
// COMBINAREA IDENTIFICATORILOR
// ============================================================

test("Extrage identificatorii dintr-o singură sursă", () => {
  const result = mergeEntityIds([{ id: "D001" }, { id: "D002" }]);

  assert.deepEqual([...result], ["D001", "D002"]);
});

test("Combină identificatorii din două surse", () => {
  const current = [{ id: "D001" }, { id: "D002" }];
  const legacy = [{ id: "D003" }, { id: "D004" }];

  const result = mergeEntityIds(current, legacy);

  assert.deepEqual([...result], ["D001", "D002", "D003", "D004"]);
});

test("Combină identificatorii din mai multe surse", () => {
  const result = mergeEntityIds(
    [{ id: "D001" }],
    [{ id: "D002" }],
    [{ id: "D003" }],
  );

  assert.deepEqual([...result], ["D001", "D002", "D003"]);
});

// ============================================================
// ELIMINAREA DUPLICATELOR
// ============================================================

test("Elimină duplicatele din aceeași sursă", () => {
  const result = mergeEntityIds([
    { id: "D001" },
    { id: "D001" },
    { id: "D002" },
  ]);

  assert.deepEqual([...result], ["D001", "D002"]);
});

test("Elimină duplicatele dintre surse diferite", () => {
  const result = mergeEntityIds(
    [{ id: "D001" }, { id: "D002" }],
    [{ id: "D002" }, { id: "D003" }],
  );

  assert.deepEqual([...result], ["D001", "D002", "D003"]);
});

test("Păstrează ordinea primei apariții", () => {
  const result = mergeEntityIds(
    [{ id: "D003" }, { id: "D001" }],
    [{ id: "D002" }, { id: "D003" }],
  );

  assert.deepEqual([...result], ["D003", "D001", "D002"]);
});

// ============================================================
// NORMALIZAREA IDENTIFICATORILOR
// ============================================================

test("Elimină spațiile exterioare", () => {
  const result = mergeEntityIds([{ id: "  D001  " }, { id: " D002 " }]);

  assert.deepEqual([...result], ["D001", "D002"]);
});

test("Elimină duplicatele după normalizare", () => {
  const result = mergeEntityIds([
    { id: "D001" },
    { id: " D001 " },
    { id: "D001  " },
  ]);

  assert.deepEqual([...result], ["D001"]);
});

test("Ignoră identificatorii goi", () => {
  const result = mergeEntityIds([
    { id: "" },
    { id: "   " },
    { id: "\t\n" },
    { id: "D001" },
  ]);

  assert.deepEqual([...result], ["D001"]);
});

test("Ignoră identificatorii istorici cu tipuri invalide", () => {
  const result = mergeEntityIds([
    { id: null },
    { id: undefined },
    { id: 123 },
    { id: false },
    {},
    { id: "D001" },
  ]);

  assert.deepEqual([...result], ["D001"]);
});

test("Păstrează identificatorii în format UUID", () => {
  const id = "550e8400-e29b-41d4-a716-446655440000";

  const result = mergeEntityIds([{ id }]);

  assert.deepEqual([...result], [id]);
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică sursele originale", () => {
  const current = Object.freeze([Object.freeze({ id: " D001 " })]);

  const legacy = Object.freeze([Object.freeze({ id: "D002" })]);

  mergeEntityIds(current, legacy);

  assert.equal(current[0].id, " D001 ");
  assert.equal(legacy[0].id, "D002");
});

test("Returnează liste independente la apeluri succesive", () => {
  const source = [{ id: "D001" }];

  const first = mergeEntityIds(source);
  const second = mergeEntityIds(source);

  assert.notStrictEqual(first, second);
});

// ============================================================
// VOLUME MARI DE DATE
// ============================================================

test("Combină 15000 de identificatori și elimină duplicatele", () => {
  const current = Array.from({ length: 15000 }, (_, index) => ({
    id: `ID${index}`,
  }));

  const legacy = current.slice(0, 5000);

  const result = mergeEntityIds(current, legacy);

  assert.equal(result.length, 15000);
  assert.equal(result[0], "ID0");
  assert.equal(result[14999], "ID14999");
});
