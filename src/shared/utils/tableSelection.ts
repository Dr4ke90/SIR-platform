import type {
  AllMatchingTableSelection,
  ExplicitTableSelection,
  TableSelection,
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

// Selectăm toate rezultatele corespunzătoare filtrelor active.
export function createAllMatchingSelection<TFilters>(
  filters: TFilters,
  total: number,
): AllMatchingTableSelection<TFilters> {
  // Acceptăm exclusiv un număr valid de rezultate.
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new RangeError("Numărul total de rezultate este invalid.");
  }

  return {
    mode: "allMatching",
    filters: structuredClone(filters),
    total,
    excludedIds: [],
  };
}

// ============================================================
// SELECTAREA ÎNREGISTRĂRILOR
// ============================================================

// Păstrăm tipul selecției explicite pentru utilizările existente.
export function selectTableRows(
  selection: ExplicitTableSelection,
  ids: readonly TableSelectionId[],
): ExplicitTableSelection;

export function selectTableRows<TFilters>(
  selection: AllMatchingTableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): AllMatchingTableSelection<TFilters>;

export function selectTableRows<TFilters>(
  selection: TableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): TableSelection<TFilters>;

export function selectTableRows<TFilters>(
  selection: TableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): TableSelection<TFilters> {
  // În selecția globală, reselectarea elimină excluderile.
  if (selection.mode === "allMatching") {
    const restoredIds = new Set(ids);

    return {
      ...selection,
      excludedIds: selection.excludedIds.filter((id) => !restoredIds.has(id)),
    };
  }

  // În selecția explicită, prevenim duplicatele.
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

export function deselectTableRows(
  selection: ExplicitTableSelection,
  ids: readonly TableSelectionId[],
): ExplicitTableSelection;

export function deselectTableRows<TFilters>(
  selection: AllMatchingTableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): AllMatchingTableSelection<TFilters>;

export function deselectTableRows<TFilters>(
  selection: TableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): TableSelection<TFilters>;

export function deselectTableRows<TFilters>(
  selection: TableSelection<TFilters>,
  ids: readonly TableSelectionId[],
): TableSelection<TFilters> {
  // În selecția globală, memorăm identificatorii excluși.
  if (selection.mode === "allMatching") {
    const excludedIds = new Set(selection.excludedIds);

    for (const id of ids) {
      excludedIds.add(id);
    }

    return {
      ...selection,
      excludedIds: [...excludedIds],
    };
  }

  // În selecția explicită, eliminăm identificatorii solicitați.
  const removedIds = new Set(ids);

  return {
    mode: "explicit",
    selectedIds: selection.selectedIds.filter((id) => !removedIds.has(id)),
  };
}

// ============================================================
// VERIFICAREA SELECȚIEI
// ============================================================

// Verificăm selecția unei înregistrări din rezultatele active.
export function isTableRowSelected<TFilters>(
  selection: TableSelection<TFilters>,
  id: TableSelectionId,
): boolean {
  if (selection.mode === "allMatching") {
    return !selection.excludedIds.includes(id);
  }

  return selection.selectedIds.includes(id);
}

// ============================================================
// NUMĂRUL ÎNREGISTRĂRILOR SELECTATE
// ============================================================

// Calculăm numărul selecțiilor fără încărcarea tuturor rezultatelor.
export function getTableSelectionCount<TFilters>(
  selection: TableSelection<TFilters>,
): number {
  if (selection.mode === "allMatching") {
    return Math.max(0, selection.total - selection.excludedIds.length);
  }

  return selection.selectedIds.length;
}

// ============================================================
// CONVERSIA PENTRU MATERIAL REACT TABLE
// ============================================================

// Construim starea selecției exclusiv pentru pagina afișată.
// Identificatorii paginii trebuie să aparțină rezultatelor active.
export function getPageRowSelection<TFilters>(
  selection: TableSelection<TFilters>,
  pageIds: readonly TableSelectionId[],
): Record<string, boolean> {
  const rowSelection: Record<string, boolean> = {};

  // Construim o singură dată indexul identificatorilor.
  const ids = new Set(
    selection.mode === "allMatching"
      ? selection.excludedIds
      : selection.selectedIds,
  );

  for (const id of pageIds) {
    const selected =
      selection.mode === "allMatching" ? !ids.has(id) : ids.has(id);

    if (selected) {
      rowSelection[id] = true;
    }
  }

  return rowSelection;
}
