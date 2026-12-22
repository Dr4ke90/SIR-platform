import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";
import type { MovementType } from "@/features/movements/types/movement.type";

// Verificăm dacă valoarea reprezintă un tip de mișcare valid.
export function isMovementType(value: unknown): value is MovementType {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(MOVEMENT_TYPES, value)
  );
}
