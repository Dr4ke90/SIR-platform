import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateHandoverMovementItem } from "@/features/movements/types/createMovement.type";

import type { HandoverMovementItem } from "@/features/movements/types/movementItem.type";

import { buildBaseMovementItem } from "@/features/movements/server/builders/buildBaseMovementItem";

export function buildHandoverMovementItem(
  equipment: CustodyEquipment,
  item: CreateHandoverMovementItem,
  stockroomNames?: ReadonlyMap<string, string>,
): HandoverMovementItem {
  return {
    ...buildBaseMovementItem(equipment, item, stockroomNames),

    // Păstrăm modul de alocare selectat la predare.
    assignmentMode: item.assignmentMode,
  };
}
