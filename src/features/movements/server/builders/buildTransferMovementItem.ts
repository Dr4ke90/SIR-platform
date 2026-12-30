import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateMovementItem } from "@/features/movements/types/createMovement.type";

import type { MovementItem } from "@/features/movements/types/movementItem.type";

import { buildBaseMovementItem } from "@/features/movements/server/builders/buildBaseMovementItem";

// Construim articolul de transfer păstrând
// modul de alocare existent al echipamentului.
export function buildTransferMovementItem(
  equipment: CustodyEquipment,
  item: CreateMovementItem,
): MovementItem {
  return {
    ...buildBaseMovementItem(equipment, item),
    assignmentMode: equipment.assignmentMode ?? null,
  };
}
