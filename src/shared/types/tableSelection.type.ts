// Identificatorul unic al unei înregistrări din tabel.
export type TableSelectionId = string;

// ============================================================
// SELECȚIE INDIVIDUALĂ
// ============================================================

// Memorăm identificatorii selectați explicit,
// indiferent de pagina pe care se află înregistrările.
export interface ExplicitTableSelection {
  mode: "explicit";
  selectedIds: TableSelectionId[];
}

// ============================================================
// SELECȚIA TUTUROR REZULTATELOR
// ============================================================

// Memorăm criteriile active la momentul selecției generale,
// numărul rezultatelor și identificatorii excluși ulterior.
export interface AllMatchingTableSelection<TFilters> {
  mode: "allMatching";
  filters: TFilters;
  total: number;
  excludedIds: TableSelectionId[];
}

// ============================================================
// STAREA SELECȚIEI
// ============================================================

// Permitem ambele moduri de selecție,
// independent de modulul de business.
export type TableSelection<TFilters> =
  | ExplicitTableSelection
  | AllMatchingTableSelection<TFilters>;
