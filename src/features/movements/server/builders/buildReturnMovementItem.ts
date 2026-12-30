import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateReturnMovementItem } from "@/features/movements/types/createMovement.type";

import type { ReturnMovementItem } from "@/features/movements/types/movementItem.type";

import { MovementError } from "@/features/movements/server/errors/MovementError";

import { buildBaseMovementItem } from "@/features/movements/server/builders/buildBaseMovementItem";

// Construim articolul de retur și eliminăm alocarea activă.
export function buildReturnMovementItem(
  equipment: CustodyEquipment,
  item: CreateReturnMovementItem,
): ReturnMovementItem {
  const baseItem = {
    ...buildBaseMovementItem(equipment, item),
    assignmentMode: null,
  };

  // Echipamentele returnate defecte necesită
  // consemnarea motivului defecțiunii.
  if (item.returnStatus === "Defect") {
    const defectReason = item.defectReason.trim();

    if (!defectReason) {
      throw new MovementError(
        "Motivul defecțiunii este obligatoriu.",
        400,
        "items",
      );
    }

    return {
      ...baseItem,
      returnStatus: "Defect",
      defectReason,
    };
  }

  return {
    ...baseItem,
    returnStatus: "Disponibil",
  };
}
