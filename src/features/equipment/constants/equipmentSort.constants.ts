import type {
  EquipmentFilters,
  EquipmentSortField,
  EquipmentStatusFilter,
} from "@/features/equipment/types/equipmentQuery.type";
import type {
  EquipmentSortStrategy,
  EquipmentRelationalSortField,
  EquipmentRelationSortConfig,
} from "@/features/equipment/types/equipmentSort.type";

// Stabilim strategia de sortare pentru fiecare proprietate
// disponibilă în tabelul principal al inventarului.
export const EQUIPMENT_SORT_STRATEGIES = {
  // Proprietăți directe.
  id: "direct",
  type: "direct",
  model: "direct",
  series: "direct",

  // Proprietăți calculate.
  stockStatus: "computed",
  assignmentMode: "computed",

  // Proprietăți relaționale.
  custodianName: "relational",
  projectName: "relational",
  stockroomName: "relational",
  ownerDepartmentName: "relational",
  departmentName: "relational",
  locationName: "relational",
} as const satisfies Record<EquipmentSortField, EquipmentSortStrategy>;

// ============================================================
// ORDINEA OPERAȚIONALĂ A STATUSURILOR
// ============================================================

// Stabilim ordinea utilizată la sortarea crescătoare.
// Sortarea descrescătoare inversează această ordine.
export const EQUIPMENT_STATUS_SORT_ORDER = {
  Disponibil: 1,
  Atribuit: 2,
  Defect: 3,
  "În service": 4,
  "De casat": 5,
  Pierdut: 6,
  Casat: 7,
  Neclasificat: 8,
} as const satisfies Record<EquipmentStatusFilter, number>;

// ============================================================
// ORDINEA MODURILOR DE ALOCARE
// ============================================================

// Includem atât modurile persistente, cât și valorile
// calculate pentru echipamentele istorice sau nealocate.
export const EQUIPMENT_ASSIGNMENT_SORT_ORDER = {
  mobile: 1,
  fixed: 2,
  unspecified: 3,
  none: 4,
} as const satisfies Record<
  NonNullable<EquipmentFilters["assignmentMode"]>,
  number
>;

// ============================================================
// CONFIGURAȚIA SORTĂRII RELAȚIONALE
// ============================================================

// Stabilim relația și identificatorul utilizat pentru
// fiecare coloană relațională din inventar.
export const EQUIPMENT_RELATIONAL_SORT_CONFIG = {
  // Responsabilul echipamentului.
  custodianName: {
    relation: "employee",
    localField: "custodianId",
    excludeReserve: true,
  },

  // Proiectul asociat echipamentului.
  projectName: {
    relation: "project",
    localField: "projectId",
    excludeReserve: true,
  },

  // Gestiunea în care se află echipamentul.
  stockroomName: {
    relation: "stockroom",
    localField: "stockroomId",
  },

  // Departamentul proprietar al echipamentului.
  ownerDepartmentName: {
    relation: "department",
    localField: "ownerDepartmentId",
  },

  // Departamentul curent, determinat prioritar din gestiune.
  departmentName: {
    relation: "department",
    localField: "departmentId",
    placementField: "departmentId",
  },

  // Locația curentă, determinată prioritar din gestiune.
  locationName: {
    relation: "location",
    localField: "locationId",
    placementField: "locationId",
  },
} as const satisfies Record<
  EquipmentRelationalSortField,
  EquipmentRelationSortConfig
>;
