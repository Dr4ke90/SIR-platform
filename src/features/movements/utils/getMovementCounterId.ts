import type { MovementType } from "@/features/movements/types/movement.type";

// Construiește identificatorul unic al contorului
// pentru fiecare tip de mișcare.
export function getMovementCounterId(type: MovementType): string {
  return `movements.${type}`;
}
