import { ASSIGNMENT_MODE_DEFAULTS } from "@/features/equipment/constants/assignmentModeDefaults";

import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

// Determinăm modul de alocare sugerat pentru tipul echipamentului.
export function getDefaultAssignmentMode(
  type: string | null | undefined,
): AssignmentMode | null {
  // Echipamentele fără tip necesită selectarea manuală.
  if (!type?.trim()) {
    return null;
  }

  const normalizedType = type.trim();

  // Verificăm dacă tipul are o configurație proprie.
  if (!Object.hasOwn(ASSIGNMENT_MODE_DEFAULTS, normalizedType)) {
    return null;
  }

  // Returnăm valoarea configurată pentru tipul echipamentului.
  return ASSIGNMENT_MODE_DEFAULTS[normalizedType] ?? null;
}
