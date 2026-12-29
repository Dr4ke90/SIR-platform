import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import type { TableSelection } from "@/shared/types/tableSelection.type";

import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

// Reprezentarea minimală a unui echipament selectat.
// Păstrăm exclusiv proprietățile necesare verificării
// eligibilității și permisiunilor pentru acțiunile în masă.
export type EquipmentSelectionItem = Pick<
  EquipmentListItem,
  | "id"
  | "type"
  | "category"
  | "stockStatus"
  | "custodianId"
  | "stockroomId"
  | "assignmentMode"
>;

// ============================================================
// CRITERIILE SELECȚIEI GLOBALE
// ============================================================

// Păstrăm exclusiv criteriile care determină echipamentele
// incluse în rezultatele inventarului.
// Paginarea și sortarea nu influențează selecția.
export interface EquipmentSelectionCriteria {
  search?: string;
  filters: EquipmentFilters;
}

// ============================================================
// SELECȚIA ECHIPAMENTELOR
// ============================================================

// Specializăm mecanismul generic de selecție pentru inventar.
export type EquipmentSelection = TableSelection<EquipmentSelectionCriteria>;

// ============================================================
// CEREREA DE REZOLVARE A SELECȚIEI GLOBALE
// ============================================================

// Transmitem criteriile selecției și identificatorii excluși.
// Serverul determină independent echipamentele accesibile.
export interface ResolveEquipmentSelectionRequest {
  criteria: EquipmentSelectionCriteria;

  // Identificatorii deselectați individual.
  excludedIds: string[];

  // Numărul echipamentelor selectate afișat în interfață.
  // Permite detectarea diferențelor de volum apărute între timp.
  expectedCount: number;
}

// ============================================================
// ELIGIBILITATEA OPERAȚIUNILOR ÎN MASĂ
// ============================================================

// Operațiunile disponibile pentru întreaga selecție.
export interface EquipmentSelectionEligibility {
  canAssignStockroom: boolean;
  canSetAssignmentMode: boolean;
}

// ============================================================
// RĂSPUNSUL SERVERULUI
// ============================================================

// Returnăm exclusiv informațiile necesare executării
// operațiunilor în masă.
export interface ResolveEquipmentSelectionResponse {
  equipmentIds: string[];
  selectedCount: number;
  eligibility: EquipmentSelectionEligibility;
}
