import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateMovementItem } from "@/features/movements/types/createMovement.type";

import type { MovementItem } from "@/features/movements/types/movementItem.type";

import { MovementError } from "@/features/movements/server/errors/MovementError";

import { buildMovementItemSnapshot } from "@/features/movements/server/builders/buildMovementItemSnapshot";

// Construim proprietățile comune tuturor articolelor
// incluse într-un proces-verbal de mișcare.
export function buildBaseMovementItem(
  equipment: CustodyEquipment,
  item: CreateMovementItem,
): Omit<MovementItem, "assignmentMode"> {
  // Prevenim asocierea accidentală a unui articol
  // cu un alt echipament din inventar.
  if (equipment.id !== item.equipmentId) {
    throw new MovementError(
      "Echipamentul identificat nu corespunde articolului selectat.",
      409,
      "items",
    );
  }

  return {
    // Referința către echipamentul din inventar.
    equipmentId: equipment.id,

    // Starea fizică declarată la momentul operațiunii.
    condition: item.condition,

    // Observațiile individuale ale articolului.
    ...(item.notes && {
      notes: item.notes,
    }),

    // Informațiile echipamentului înaintea operațiunii.
    snapshot: buildMovementItemSnapshot(equipment),
  };
}
