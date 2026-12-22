import type { StockStatus } from "@/features/equipment/types/equipmentAssignment.type";

// Informațiile echipamentului la momentul emiterii documentului.
export interface MovementItemSnapshot {
  type: string;
  category: string;
  model: string;
  series: string;
  config: string;

  // Proprietăți specifice telefoanelor și tabletelor.
  imei?: string;
  simNo?: string;
  simSn?: string;
}

// Statusurile acceptate la returnarea unui echipament.
export type MovementReturnStatus = Extract<
  StockStatus,
  "Disponibil" | "Defect"
>;

// Proprietățile comune ale unui echipament din procesul-verbal.
export interface MovementItem {
  // Referința către echipamentul din inventar.
  equipmentId: string;

  // Starea fizică la momentul operațiunii.
  condition: string;

  // Observațiile individuale ale echipamentului.
  notes?: string;

  // Informațiile istorice ale echipamentului.
  snapshot: MovementItemSnapshot;
}

// Proprietățile suplimentare ale unui echipament returnat.
export type ReturnMovementItem = MovementItem &
  (
    | {
        returnStatus: Extract<MovementReturnStatus, "Disponibil">;
        defectReason?: never;
      }
    | {
        returnStatus: Extract<MovementReturnStatus, "Defect">;
        defectReason: string;
      }
  );

// Structura comună utilizată de schema Mongoose.
// Proprietățile specifice returului sunt validate condiționat.
export interface MovementItemDocument extends MovementItem {
  returnStatus?: MovementReturnStatus;
  defectReason?: string;
}
