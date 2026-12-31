import type { MovementType } from "@/features/movements/types/movement.type";

// Rezultatul agregării MongoDB pentru fiecare tip de mișcare.
export interface MovementStatisticsRow {
  _id: MovementType;
  total: number;
}

// Statisticile afișate în navbar-ul modulului Mișcări.
export interface MovementStatistics {
  total: number;
  handovers: number;
  returns: number;
  transfers: number;
  responsibilityTransfers: number;
}
