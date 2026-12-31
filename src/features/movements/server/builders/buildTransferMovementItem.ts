import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateMovementItem } from "@/features/movements/types/createMovement.type";

import type { MovementItem } from "@/features/movements/types/movementItem.type";

import { buildBaseMovementItem } from "@/features/movements/server/builders/buildBaseMovementItem";

export function buildTransferMovementItem(
  equipment: CustodyEquipment,
  item: CreateMovementItem,
  stockroomNames?: ReadonlyMap<string, string>,
): MovementItem {
  return {
    ...buildBaseMovementItem(equipment, item, stockroomNames),

    // Transferul păstrează modul de alocare existent.
    assignmentMode: equipment.assignmentMode ?? null,
  };
}
