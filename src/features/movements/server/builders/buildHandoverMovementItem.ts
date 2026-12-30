import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateHandoverMovementItem } from "@/features/movements/types/createMovement.type";

import type { HandoverMovementItem } from "@/features/movements/types/movementItem.type";

import { buildBaseMovementItem } from "@/features/movements/server/builders/buildBaseMovementItem";

// Construim articolul de predare și stabilim modul
// de alocare selectat pentru echipament.
export function buildHandoverMovementItem(
  equipment: CustodyEquipment,
  item: CreateHandoverMovementItem,
): HandoverMovementItem {
  return {
    ...buildBaseMovementItem(equipment, item),
    assignmentMode: item.assignmentMode,
  };
}
