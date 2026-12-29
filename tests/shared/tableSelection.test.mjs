import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcțiile de selecție într-un context izolat.
const {
  createTableSelection,
  selectTableRows,
  deselectTableRows,
  isTableRowSelected,
  getTableSelectionCount,
  getPageRowSelection,
} = loadModule("src/shared/utils/tableSelection.ts");

// ============================================================
// INIȚIALIZAREA SELECȚIEI
// ============================================================

test("Inițializează o selecție individuală goală", () => {
  const selection = createTableSelection();

  assert.equal(selection.mode, "explicit");
  assert.deepEqual([...selection.selectedIds], []);
  assert.equal(getTableSelectionCount(selection), 0);
});

test("Creează selecții independente", () => {
  const first = createTableSelection();
  const second = createTableSelection();

  assert.notEqual(first, second);
  assert.notEqual(first.selectedIds, second.selectedIds);
});

// ============================================================
// SELECTAREA ÎNREGISTRĂRILOR
// ============================================================

test("Selectează o singură înregistrare", () => {
  const selection = selectTableRows(createTableSelection(), ["ID001"]);

  assert.deepEqual([...selection.selectedIds], ["ID001"]);
  assert.equal(getTableSelectionCount(selection), 1);
});

test("Selectează simultan mai multe înregistrări", () => {
  const ids = ["ID001", "ID002", "ID003"];

  const selection = selectTableRows(createTableSelection(), ids);

  assert.deepEqual([...selection.selectedIds], ids);
  assert.equal(getTableSelectionCount(selection), 3);
});

test("Elimină identificatorii duplicați", () => {
  const selection = selectTableRows(createTableSelection(), [
    "ID001",
    "ID001",
    "ID002",
    "ID002",
  ]);

  assert.deepEqual([...selection.selectedIds], ["ID001", "ID002"]);

  assert.equal(getTableSelectionCount(selection), 2);
});

test("Reselectarea unei înregistrări nu dublează selecția", () => {
  let selection = createTableSelection();

  selection = selectTableRows(selection, ["ID001"]);
  selection = selectTableRows(selection, ["ID001"]);

  assert.equal(getTableSelectionCount(selection), 1);
});

test("Selectarea unei liste goale păstrează selecția", () => {
  const initial = selectTableRows(createTableSelection(), ["ID001"]);

  const result = selectTableRows(initial, []);

  assert.deepEqual([...result.selectedIds], ["ID001"]);
});

// ============================================================
// DESELECTAREA ÎNREGISTRĂRILOR
// ============================================================

test("Deselectează o singură înregistrare", () => {
  const initial = selectTableRows(createTableSelection(), [
    "ID001",
    "ID002",
    "ID003",
  ]);

  const result = deselectTableRows(initial, ["ID002"]);

  assert.deepEqual([...result.selectedIds], ["ID001", "ID003"]);
});

test("Deselectează simultan mai multe înregistrări", () => {
  const initial = selectTableRows(createTableSelection(), [
    "ID001",
    "ID002",
    "ID003",
  ]);

  const result = deselectTableRows(initial, ["ID001", "ID003"]);

  assert.deepEqual([...result.selectedIds], ["ID002"]);
});

test("Ignoră deselectarea identificatorilor inexistenți", () => {
  const initial = selectTableRows(createTableSelection(), ["ID001"]);

  const result = deselectTableRows(initial, ["ID999"]);

  assert.deepEqual([...result.selectedIds], ["ID001"]);
});

test("Permite deselectarea tuturor înregistrărilor", () => {
  const ids = ["ID001", "ID002", "ID003"];

  const initial = selectTableRows(createTableSelection(), ids);

  const result = deselectTableRows(initial, ids);

  assert.equal(getTableSelectionCount(result), 0);
});

// ============================================================
// VERIFICAREA SELECȚIILOR
// ============================================================

test("Identifică o înregistrare selectată", () => {
  const selection = selectTableRows(createTableSelection(), ["ID001"]);

  assert.equal(isTableRowSelected(selection, "ID001"), true);
});

test("Identifică o înregistrare neselectată", () => {
  const selection = createTableSelection();

  assert.equal(isTableRowSelected(selection, "ID001"), false);
});

// ============================================================
// SELECȚII ÎNTRE PAGINI
// ============================================================

test("Păstrează selecțiile efectuate pe pagini diferite", () => {
  let selection = createTableSelection();

  // Selectăm două înregistrări de pe prima pagină.
  selection = selectTableRows(selection, ["ID001", "ID002"]);

  // Selectăm două înregistrări de pe pagina următoare.
  selection = selectTableRows(selection, ["ID051", "ID052"]);

  assert.equal(getTableSelectionCount(selection), 4);

  assert.deepEqual(
    [...selection.selectedIds],
    ["ID001", "ID002", "ID051", "ID052"],
  );
});

test("Deselectarea unei pagini păstrează celelalte selecții", () => {
  const pageOne = ["ID001", "ID002", "ID003"];
  const pageTwo = ["ID051", "ID052", "ID053"];

  let selection = createTableSelection();

  selection = selectTableRows(selection, pageOne);
  selection = selectTableRows(selection, pageTwo);

  selection = deselectTableRows(selection, pageOne);

  assert.deepEqual([...selection.selectedIds], pageTwo);
  assert.equal(getTableSelectionCount(selection), 3);
});

// ============================================================
// CONVERSIA PENTRU MATERIAL REACT TABLE
// ============================================================

test("Returnează exclusiv selecțiile paginii curente", () => {
  const selection = selectTableRows(createTableSelection(), [
    "ID001",
    "ID003",
    "ID051",
  ]);

  const result = getPageRowSelection(selection, ["ID001", "ID002", "ID003"]);

  assert.deepEqual(
    { ...result },
    {
      ID001: true,
      ID003: true,
    },
  );
});

test("Returnează o stare goală pentru o pagină fără selecții", () => {
  const selection = selectTableRows(createTableSelection(), ["ID001"]);

  const result = getPageRowSelection(selection, ["ID051", "ID052"]);

  assert.deepEqual({ ...result }, {});
});

test("Returnează o stare goală pentru o pagină fără rezultate", () => {
  const selection = selectTableRows(createTableSelection(), ["ID001"]);

  const result = getPageRowSelection(selection, []);

  assert.deepEqual({ ...result }, {});
});

// ============================================================
// IMUABILITATE
// ============================================================

test("Selectarea nu modifică starea originală", () => {
  const initial = createTableSelection();

  const result = selectTableRows(initial, ["ID001"]);

  assert.deepEqual([...initial.selectedIds], []);
  assert.notEqual(initial, result);
});

test("Deselectarea nu modifică starea originală", () => {
  const initial = selectTableRows(createTableSelection(), ["ID001", "ID002"]);

  const result = deselectTableRows(initial, ["ID001"]);

  assert.deepEqual([...initial.selectedIds], ["ID001", "ID002"]);

  assert.notEqual(initial, result);
});

// ============================================================
// VOLUME MARI DE DATE
// ============================================================

test("Gestionează corect 15.000 de identificatori sintetici", () => {
  const ids = Array.from({ length: 15000 }, (_, index) => `ID${index + 1}`);

  const selection = selectTableRows(createTableSelection(), ids);

  assert.equal(getTableSelectionCount(selection), 15000);

  const pageIds = ids.slice(500, 550);

  const pageSelection = getPageRowSelection(selection, pageIds);

  assert.equal(Object.keys(pageSelection).length, 50);

  const result = deselectTableRows(selection, pageIds);

  assert.equal(getTableSelectionCount(result), 14950);
});
