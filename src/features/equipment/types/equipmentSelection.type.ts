import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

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
