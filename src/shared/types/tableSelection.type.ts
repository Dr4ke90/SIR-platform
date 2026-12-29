// Identificatorul unic al unei înregistrări din tabel.
export type TableSelectionId = string;

// ------------------------------------------------------------
// SELECȚIE INDIVIDUALĂ
// ------------------------------------------------------------

// Memorăm exclusiv identificatorii selectați explicit,
// indiferent de pagina pe care se află înregistrările.
export interface ExplicitTableSelection {
  mode: "explicit";
  selectedIds: TableSelectionId[];
}

// ------------------------------------------------------------
// SELECȚIA TUTUROR REZULTATELOR
// ------------------------------------------------------------

// Memorăm filtrele active la momentul selecției generale
// și identificatorii excluși ulterior de utilizator.
export interface AllMatchingTableSelection<TFilters> {
  mode: "allMatching";
  filters: TFilters;
  excludedIds: TableSelectionId[];
}

// ------------------------------------------------------------
// STAREA SELECȚIEI
// ------------------------------------------------------------

// Permitem utilizarea ambelor moduri de selecție
// fără dependențe față de un modul de business.
export type TableSelection<TFilters> =
  | ExplicitTableSelection
  | AllMatchingTableSelection<TFilters>;
