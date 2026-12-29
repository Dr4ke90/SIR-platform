import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcțiile de selecție într-un context izolat.
const {
  createTableSelection,
  createAllMatchingSelection,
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

// ============================================================
// INIȚIALIZAREA SELECȚIEI GLOBALE
// ============================================================

// Construim criterii sintetice de selecție.
function createCriteria() {
  return {
    search: "Laptop",
    filters: {
      group: "sisteme",
      stockStatus: "Disponibil",
    },
  };
}

test("Selectează toate rezultatele filtrate", () => {
  const criteria = createCriteria();

  const selection = createAllMatchingSelection(criteria, 1250);

  assert.equal(selection.mode, "allMatching");
  assert.equal(selection.total, 1250);
  assert.equal(selection.excludedIds.length, 0);
  assert.equal(getTableSelectionCount(selection), 1250);
  assert.deepEqual(selection.filters, criteria);
});

test("Permite selecția globală fără rezultate", () => {
  const selection = createAllMatchingSelection({}, 0);

  assert.equal(getTableSelectionCount(selection), 0);
});

test("Nu memorează identificatorii tuturor rezultatelor", () => {
  const selection = createAllMatchingSelection({}, 15000);

  assert.equal(Object.hasOwn(selection, "selectedIds"), false);
  assert.equal(selection.excludedIds.length, 0);
});

// ============================================================
// VALIDAREA NUMĂRULUI TOTAL
// ============================================================

const invalidTotals = [
  -1,
  1.5,
  NaN,
  Infinity,
  -Infinity,
  Number.MAX_SAFE_INTEGER + 1,
  "100",
  null,
  undefined,
];

for (const total of invalidTotals) {
  test(`Respinge numărul total invalid ${String(total)}`, () => {
    assert.throws(() => createAllMatchingSelection({}, total), RangeError);
  });
}

// ============================================================
// EXCLUDEREA ÎNREGISTRĂRILOR
// ============================================================

test("Exclude o înregistrare din selecția globală", () => {
  const initial = createAllMatchingSelection({}, 100);

  const result = deselectTableRows(initial, ["ID001"]);

  assert.equal(getTableSelectionCount(result), 99);
  assert.equal(isTableRowSelected(result, "ID001"), false);
  assert.equal(isTableRowSelected(result, "ID002"), true);
});

test("Exclude simultan mai multe înregistrări", () => {
  const initial = createAllMatchingSelection({}, 100);

  const result = deselectTableRows(initial, ["ID001", "ID002", "ID003"]);

  assert.equal(getTableSelectionCount(result), 97);

  assert.deepEqual([...result.excludedIds], ["ID001", "ID002", "ID003"]);
});

test("Nu dublează identificatorii excluși", () => {
  let selection = createAllMatchingSelection({}, 100);

  selection = deselectTableRows(selection, ["ID001", "ID001"]);

  selection = deselectTableRows(selection, ["ID001"]);

  assert.equal(selection.excludedIds.length, 1);
  assert.equal(getTableSelectionCount(selection), 99);
});

test("Permite excluderea tuturor înregistrărilor", () => {
  const initial = createAllMatchingSelection({}, 3);

  const result = deselectTableRows(initial, ["ID001", "ID002", "ID003"]);

  assert.equal(getTableSelectionCount(result), 0);
});

test("Numărul selecțiilor nu devine negativ", () => {
  const initial = createAllMatchingSelection({}, 1);

  const result = deselectTableRows(initial, ["ID001", "ID002"]);

  assert.equal(getTableSelectionCount(result), 0);
});

// ============================================================
// RESELECTAREA ÎNREGISTRĂRILOR
// ============================================================

test("Reselectează o înregistrare exclusă anterior", () => {
  let selection = createAllMatchingSelection({}, 100);

  selection = deselectTableRows(selection, ["ID001"]);

  selection = selectTableRows(selection, ["ID001"]);

  assert.equal(getTableSelectionCount(selection), 100);
  assert.equal(selection.excludedIds.length, 0);
  assert.equal(isTableRowSelected(selection, "ID001"), true);
});

test("Reselectarea parțială păstrează celelalte excluderi", () => {
  let selection = createAllMatchingSelection({}, 100);

  selection = deselectTableRows(selection, ["ID001", "ID002", "ID003"]);

  selection = selectTableRows(selection, ["ID002"]);

  assert.equal(getTableSelectionCount(selection), 98);

  assert.deepEqual([...selection.excludedIds], ["ID001", "ID003"]);
});

test("Reselectarea unui identificator inclus păstrează totalul", () => {
  const initial = createAllMatchingSelection({}, 100);

  const result = selectTableRows(initial, ["ID001"]);

  assert.equal(getTableSelectionCount(result), 100);
  assert.equal(result.excludedIds.length, 0);
});

// ============================================================
// SINCRONIZAREA CU MATERIAL REACT TABLE
// ============================================================

test("Selectează toate rândurile paginii curente", () => {
  const selection = createAllMatchingSelection({}, 100);

  const result = getPageRowSelection(selection, ["ID001", "ID002", "ID003"]);

  assert.deepEqual(
    { ...result },
    {
      ID001: true,
      ID002: true,
      ID003: true,
    },
  );
});

test("Respectă excluderile pe pagina curentă", () => {
  let selection = createAllMatchingSelection({}, 100);

  selection = deselectTableRows(selection, ["ID002"]);

  const result = getPageRowSelection(selection, ["ID001", "ID002", "ID003"]);

  assert.deepEqual(
    { ...result },
    {
      ID001: true,
      ID003: true,
    },
  );
});

test("Păstrează excluderile între pagini", () => {
  let selection = createAllMatchingSelection({}, 100);

  selection = deselectTableRows(selection, ["ID001"]);
  selection = deselectTableRows(selection, ["ID051"]);

  const firstPage = getPageRowSelection(selection, ["ID001", "ID002"]);

  const secondPage = getPageRowSelection(selection, ["ID051", "ID052"]);

  assert.deepEqual({ ...firstPage }, { ID002: true });
  assert.deepEqual({ ...secondPage }, { ID052: true });

  assert.equal(getTableSelectionCount(selection), 98);
});

// ============================================================
// IMUABILITATEA SELECȚIEI GLOBALE
// ============================================================

test("Păstrează o copie independentă a filtrelor", () => {
  const criteria = createCriteria();

  const selection = createAllMatchingSelection(criteria, 100);

  criteria.search = "Monitor";
  criteria.filters.group = "periferice";

  assert.equal(selection.filters.search, "Laptop");
  assert.equal(selection.filters.filters.group, "sisteme");

  assert.notEqual(selection.filters, criteria);
  assert.notEqual(selection.filters.filters, criteria.filters);
});

test("Excluderea nu modifică selecția originală", () => {
  const initial = createAllMatchingSelection({}, 100);

  const result = deselectTableRows(initial, ["ID001"]);

  assert.notEqual(initial, result);
  assert.equal(initial.excludedIds.length, 0);
  assert.equal(result.excludedIds.length, 1);
});

test("Reselectarea nu modifică selecția originală", () => {
  const initial = deselectTableRows(createAllMatchingSelection({}, 100), [
    "ID001",
  ]);

  const result = selectTableRows(initial, ["ID001"]);

  assert.equal(initial.excludedIds.length, 1);
  assert.equal(result.excludedIds.length, 0);
});

// ============================================================
// VOLUME MARI DE DATE
// ============================================================

test("Gestionează selecția globală a 15.000 de rezultate", () => {
  let selection = createAllMatchingSelection(createCriteria(), 15000);

  const excludedIds = Array.from(
    { length: 50 },
    (_, index) => `ID${index + 1}`,
  );

  selection = deselectTableRows(selection, excludedIds);

  assert.equal(getTableSelectionCount(selection), 14950);
  assert.equal(selection.excludedIds.length, 50);

  // Reselectăm primele zece înregistrări.
  selection = selectTableRows(selection, excludedIds.slice(0, 10));

  assert.equal(getTableSelectionCount(selection), 14960);
  assert.equal(selection.excludedIds.length, 40);
});

test("Gestionează un milion de rezultate fără memorarea ID-urilor", () => {
  const selection = createAllMatchingSelection({}, 1000000);

  assert.equal(getTableSelectionCount(selection), 1000000);
  assert.equal(selection.excludedIds.length, 0);

  const pageIds = Array.from({ length: 50 }, (_, index) => `ID${index + 1}`);

  const pageSelection = getPageRowSelection(selection, pageIds);

  assert.equal(Object.keys(pageSelection).length, 50);
});
