import type {
  PaginatedQuery,
  PaginatedResult,
} from "@/shared/types/pagination.type";
import type { EquipmentGroupValue } from "@/features/equipment/constants/equipmentFilters";
import type {
  AssignmentMode,
  StockStatus,
} from "@/features/equipment/types/equipmentAssignment.type";

import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

// Statusurile disponibile pentru filtrarea inventarului.
// Neclasificat reprezintă un status calculat pentru articolele istorice.
export type EquipmentStatusFilter = StockStatus | "Neclasificat";

// Filtrele disponibile pentru lista echipamentelor.
export interface EquipmentFilters {
  // Identificarea echipamentului.
  id?: string;
  type?: string;
  category?: string;
  // Grupul selectat prin filtrele rapide ale inventarului.
  group?: EquipmentGroupValue;
  model?: string;
  series?: string;

  // Statusul operațional și modul de alocare.
  stockStatus?: EquipmentStatusFilter;
  assignmentMode?: AssignmentMode | "unspecified" | "none";

  // Responsabilul echipamentului.
  custodianId?: string;
  custodianName?: string;

  // Proiectul asociat.
  projectId?: string;
  projectName?: string;

  // Gestiunea curentă și gestiunea de origine.
  stockroomId?: string;
  stockroomName?: string;
  originRoomId?: string;

  // Departamentul proprietar al echipamentului.
  ownerDepartmentId?: string;
  ownerDepartmentName?: string;

  // Departamentul asociat.
  departmentId?: string;
  departmentName?: string;

  // Locația echipamentului.
  locationId?: string;
  locationName?: string;
}

// Câmpurile după care permitem sortarea inventarului.
export type EquipmentSortField =
  | "id"
  | "type"
  | "model"
  | "series"
  | "stockStatus"
  | "custodianName"
  | "assignmentMode"
  | "projectName"
  | "stockroomName"
  | "ownerDepartmentName"
  | "departmentName"
  | "locationName";

// Parametrii unei interogări paginate pentru inventar.
export type EquipmentQuery = PaginatedQuery<
  EquipmentFilters,
  EquipmentSortField
>;

// Rezultatul unei interogări paginate pentru inventar.
export type EquipmentQueryResult = PaginatedResult<EquipmentListItem>;
