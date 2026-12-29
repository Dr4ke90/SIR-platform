import type {
  ExplicitTableSelection,
  TableSelectionId,
} from "@/shared/types/tableSelection.type";

// ============================================================
// INIȚIALIZAREA SELECȚIEI
// ============================================================

// Creăm o selecție individuală goală.
export function createTableSelection(): ExplicitTableSelection {
  return {
    mode: "explicit",
    selectedIds: [],
  };
}

// ============================================================
// SELECTAREA ÎNREGISTRĂRILOR
// ============================================================

// Adăugăm identificatorii selectați fără a introduce duplicate.
export function selectTableRows(
  selection: ExplicitTableSelection,
  ids: readonly TableSelectionId[],
): ExplicitTableSelection {
  const selectedIds = new Set(selection.selectedIds);

  for (const id of ids) {
    selectedIds.add(id);
  }

  return {
    mode: "explicit",
    selectedIds: [...selectedIds],
  };
}

// ============================================================
// DESELECTAREA ÎNREGISTRĂRILOR
// ============================================================

// Eliminăm exclusiv identificatorii solicitați.
// Selecțiile de pe celelalte pagini sunt păstrate.
export function deselectTableRows(
  selection: ExplicitTableSelection,
  ids: readonly TableSelectionId[],
): ExplicitTableSelection {
  const excludedIds = new Set(ids);

  return {
    mode: "explicit",
    selectedIds: selection.selectedIds.filter((id) => !excludedIds.has(id)),
  };
}

// ============================================================
// VERIFICAREA SELECȚIEI
// ============================================================

// Verificăm dacă o înregistrare este selectată.
export function isTableRowSelected(
  selection: ExplicitTableSelection,
  id: TableSelectionId,
): boolean {
  return selection.selectedIds.includes(id);
}

// ============================================================
// NUMĂRUL ÎNREGISTRĂRILOR SELECTATE
// ============================================================

// Determinăm numărul total de selecții, indiferent de pagină.
export function getTableSelectionCount(
  selection: ExplicitTableSelection,
): number {
  return selection.selectedIds.length;
}

// ============================================================
// CONVERSIA PENTRU MATERIAL REACT TABLE
// ============================================================

// Construim starea selecției utilizată de MRT pentru pagina curentă.
// Evităm parcurgerea repetată a listei de identificatori selectați.
export function getPageRowSelection(
  selection: ExplicitTableSelection,
  pageIds: readonly TableSelectionId[],
): Record<string, boolean> {
  const selectedIds = new Set(selection.selectedIds);

  const rowSelection: Record<string, boolean> = {};

  for (const id of pageIds) {
    if (selectedIds.has(id)) {
      rowSelection[id] = true;
    }
  }

  return rowSelection;
}
