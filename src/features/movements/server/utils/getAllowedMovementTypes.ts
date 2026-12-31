import { can } from "@/features/permissions/policy";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { MovementType } from "@/features/movements/types/movement.type";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Stabilim tipurile de mișcare accesibile utilizatorului.
// Administratorii au acces la toate tipurile de documente.
export function getAllowedMovementTypes(
  actor: Actor,
): MovementType[] | undefined {
  // Administratorii nu necesită restricții de filtrare.
  if (actor.role === "admin") {
    return undefined;
  }

  const allowedTypes: MovementType[] = [];

  // Permisiunile asociate proceselor-verbale de predare.
  if (can(actor, "handovers", "view")) {
    allowedTypes.push("handover");
  }

  // Permisiunile asociate proceselor-verbale de retur.
  if (can(actor, "returns", "view")) {
    allowedTypes.push("return");
  }

  // Transferurile și schimbarea responsabilului rămân
  // rezervate administratorilor până la introducerea
  // permisiunilor dedicate modulului Mișcări.

  if (allowedTypes.length === 0) {
    throw new MovementError(
      "Nu ai permisiunea de a vizualiza procesele-verbale.",
      403,
    );
  }

  return allowedTypes;
}
