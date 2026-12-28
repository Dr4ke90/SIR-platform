import type {
  EquipmentFilters,
  EquipmentSortField,
} from "@/features/equipment/types/equipmentQuery.type";

import type { SortDirection } from "@/shared/types/pagination.type";

// ============================================================
// CONFIGURAREA SORTĂRII
// ============================================================

// Câmpurile după care permitem sortarea inventarului.
export const EQUIPMENT_SORT_FIELDS = [
  "id",
  "type",
  "model",
  "series",
  "stockStatus",
  "custodianName",
  "assignmentMode",
  "projectName",
  "stockroomName",
  "ownerDepartmentName",
  "departmentName",
  "locationName",
] as const satisfies readonly EquipmentSortField[];

// Configurația implicită utilizată de validatorul comun.
export const EQUIPMENT_PAGINATION_CONFIG = {
  sortFields: EQUIPMENT_SORT_FIELDS,
  defaultSortField: "id",
  defaultSortDirection: "desc",
} as const satisfies {
  sortFields: readonly EquipmentSortField[];
  defaultSortField: EquipmentSortField;
  defaultSortDirection: SortDirection;
};

// ============================================================
// CONFIGURAREA FILTRELOR
// ============================================================

// Proprietățile acceptate pentru filtrarea inventarului.
export const EQUIPMENT_FILTER_FIELDS = [
  // Identificarea echipamentului.
  "id",
  "type",
  "category",
  "group",
  "model",
  "series",

  // Statusul și modul de alocare.
  "stockStatus",
  "assignmentMode",

  // Responsabilul echipamentului.
  "custodianId",
  "custodianName",

  // Proiectul asociat.
  "projectId",
  "projectName",

  // Gestiunea curentă și gestiunea de origine.
  "stockroomId",
  "stockroomName",
  "originRoomId",

  "ownerDepartmentId",
  "ownerDepartmentName",

  // Departamentul asociat.
  "departmentId",
  "departmentName",

  // Locația echipamentului.
  "locationId",
  "locationName",
] as const satisfies readonly (keyof EquipmentFilters)[];

// ============================================================
// CONFIGURAREA PARAMETRILOR API
// ============================================================

// Parametrii acceptați de endpoint-ul listei de echipamente.
export const EQUIPMENT_QUERY_PARAMS = [
  "page",
  "pageSize",
  "sortBy",
  "sortDirection",
  "search",
  ...EQUIPMENT_FILTER_FIELDS,
] as const;

// ============================================================
// CONFIGURAREA CĂUTĂRII
// ============================================================

// Limitele utilizate pentru validarea căutărilor și filtrelor.
export const EQUIPMENT_QUERY_LIMITS = {
  MAX_SEARCH_LENGTH: 100,
  MAX_FILTER_LENGTH: 150,
  MAX_ID_LENGTH: 50,
} as const;
