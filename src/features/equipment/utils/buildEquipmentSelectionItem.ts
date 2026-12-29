import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

// Extragem proprietățile necesare operațiunilor în masă.
// Evităm păstrarea în memorie a întregului rând din inventar.
export function buildEquipmentSelectionItem(
  equipment: EquipmentListItem,
): EquipmentSelectionItem {
  return {
    id: equipment.id,
    type: equipment.type,
    category: equipment.category,
    stockStatus: equipment.stockStatus,
    custodianId: equipment.custodianId,
    stockroomId: equipment.stockroomId,
    assignmentMode: equipment.assignmentMode,
  };
}
