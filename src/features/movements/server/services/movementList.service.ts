import "server-only";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type {
  MovementQuery,
  MovementQueryResult,
} from "@/features/movements/types/movementQuery.type";

import { getMovements } from "@/features/movements/server/repositories/movement.repository";

import { getAllowedMovementTypes } from "@/features/movements/server/utils/getAllowedMovementTypes";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Obținem lista paginată a proceselor-verbale,
// respectând permisiunile utilizatorului autentificat.
export async function getMovementList(
  query: MovementQuery,
  actor: Actor,
): Promise<MovementQueryResult> {
  const allowedTypes = getAllowedMovementTypes(actor);

  const requestedType = query.filters?.type;

  // Respingem solicitarea explicită a unui tip neautorizat.
  if (
    allowedTypes !== undefined &&
    requestedType &&
    !allowedTypes.includes(requestedType)
  ) {
    throw new MovementError(
      "Nu ai permisiunea de a vizualiza acest tip de mișcare.",
      403,
      "type",
    );
  }

  return getMovements(query, allowedTypes);
}
