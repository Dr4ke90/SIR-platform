import type { MovementDocument } from "@/features/movements/types/movement.type";

// Informațiile agregate despre o gestiune
// la momentul emiterii procesului-verbal.
export interface MovementStockroomSummary {
  stockroomId: string;
  stockroomName: string;
  itemCount: number;
}

// Informațiile necesare afișării unui proces-verbal
// în tabelul principal al modulului Mișcări.
export interface MovementListItem extends Pick<
  MovementDocument,
  "id" | "type" | "date" | "createdBy" | "createdByName" | "createdAt"
> {
  // Denumirea sursei în funcție de tipul mișcării.
  sourceName: string;

  // Denumirea destinației în funcție de tipul mișcării.
  destinationName: string;

  // Gestiunile implicate și numărul echipamentelor aferente.
  stockrooms: MovementStockroomSummary[];

  // Numărul total de echipamente incluse în document.
  itemCount: number;
}
