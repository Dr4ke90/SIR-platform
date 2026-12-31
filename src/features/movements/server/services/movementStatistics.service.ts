import "server-only";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { MovementStatistics } from "@/features/movements/types/movementStatistics.type";

import { getMovementStatistics } from "@/features/movements/server/repositories/movement.repository";

import { getAllowedMovementTypes } from "@/features/movements/server/utils/getAllowedMovementTypes";

import { buildMovementStatistics } from "@/features/movements/server/utils/buildMovementStatistics";

// Calculăm statisticile documentelor accesibile utilizatorului.
export async function readMovementStatistics(
  actor: Actor,
): Promise<MovementStatistics> {
  // Determinăm tipurile de documente autorizate.
  const allowedTypes = getAllowedMovementTypes(actor);

  // Obținem numărul documentelor grupate după tip.
  const rows = await getMovementStatistics(allowedTypes);

  // Construim rezultatul utilizat în navbar.
  return buildMovementStatistics(rows);
}
