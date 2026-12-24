import "server-only";
import type { ClientSession } from "mongoose";

import {
  allocateDocumentId,
  previewDocumentId,
} from "@/infrastructure/counters/services/counter.service";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";
import type { MovementType } from "@/features/movements/types/movement.type";
import { getMovementCounterId } from "@/features/movements/utils/getMovementCounterId";
import { isMovementType } from "@/features/movements/utils/isMovementType";
import { resolveMovementInitialSequence } from "@/features/movements/server/services/resolveMovementInitialSequence";

// Previzualizează următorul număr de proces-verbal
// fără să modifice valoarea contorului.
// Previzualizăm următorul număr de proces-verbal
// fără să modificăm sau să rezervăm contorul.
export async function previewMovementId(type: MovementType): Promise<string> {
  // Validăm tipul mișcării solicitate.
  if (!isMovementType(type)) {
    throw new Error("Tipul de mișcare este invalid.");
  }

  // Generăm identificatorul pe baza contorului existent.
  // Dacă acesta lipsește, determinăm ultimul număr utilizat.
  return previewDocumentId(
    getMovementCounterId(type),
    MOVEMENT_TYPES[type].prefix,
    4,
    () => resolveMovementInitialSequence(type),
  );
}

// Alocă numărul definitiv al procesului-verbal
// în cadrul tranzacției de salvare.
// Alocăm numărul definitiv al procesului-verbal
// în cadrul tranzacției de salvare.
export async function allocateMovementId(
  type: MovementType,
  session: ClientSession,
): Promise<string> {
  // Validăm tipul mișcării solicitate.
  if (!isMovementType(type)) {
    throw new Error("Tipul de mișcare este invalid.");
  }

  // Inițializăm automat contorul dacă acesta lipsește,
  // apoi alocăm următorul număr disponibil.
  return allocateDocumentId(
    getMovementCounterId(type),
    MOVEMENT_TYPES[type].prefix,
    session,
    4,
    (transactionSession) =>
      resolveMovementInitialSequence(type, transactionSession),
  );
}
