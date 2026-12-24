import "server-only";

import type { ClientSession } from "mongoose";

import type { MovementType } from "@/features/movements/types/movement.type";

import { getLastHandoverSequence } from "@/features/handovers/server/repositories/handoverRepo";

import { getLastReturnSequence } from "@/features/returns/server/repositories/returnRepo";

import { getLastMovementSequence } from "@/features/movements/server/repositories/movement.repository";

// Determinăm valoarea inițială a contorului pe baza
// documentelor existente în colecțiile vechi și noi.
export async function resolveMovementInitialSequence(
  type: MovementType,
  session?: ClientSession,
): Promise<number> {
  // Identificăm ultimul număr din colecția unificată.
  const movementSequence = await getLastMovementSequence(type, session);

  switch (type) {
    case "handover": {
      // Verificăm și documentele din vechea colecție de predări.
      const legacySequence = await getLastHandoverSequence(session);

      return Math.max(movementSequence, legacySequence);
    }

    case "return": {
      // Verificăm și documentele din vechea colecție de retururi.
      const legacySequence = await getLastReturnSequence(session);

      return Math.max(movementSequence, legacySequence);
    }

    default:
      // Celelalte tipuri de mișcare există exclusiv
      // în colecția unificată.
      return movementSequence;
  }
}
