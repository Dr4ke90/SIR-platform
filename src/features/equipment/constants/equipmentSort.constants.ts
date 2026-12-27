import type { EquipmentSortField } from "@/features/equipment/types/equipmentQuery.type";

import type { EquipmentSortStrategy } from "@/features/equipment/types/equipmentSort.type";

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
