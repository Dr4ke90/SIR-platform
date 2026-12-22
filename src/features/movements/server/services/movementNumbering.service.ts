import type { ClientSession } from "mongoose";

import {
  allocateDocumentId,
  previewDocumentId,
} from "@/infrastructure/counters/services/counter.service";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";
import type { MovementType } from "@/features/movements/types/movement.type";
import { getMovementCounterId } from "@/features/movements/utils/getMovementCounterId";
import { isMovementType } from "@/features/movements/utils/isMovementType";

// Previzualizează următorul număr de proces-verbal
// fără să modifice valoarea contorului.
export async function previewMovementId(type: MovementType): Promise<string> {
  if (!isMovementType(type)) {
    throw new Error("Tipul de mișcare este invalid.");
  }

  return previewDocumentId(
    getMovementCounterId(type),
    MOVEMENT_TYPES[type].prefix,
  );
}

// Alocă numărul definitiv al procesului-verbal
// în cadrul tranzacției de salvare.
export async function allocateMovementId(
  type: MovementType,
  session: ClientSession,
): Promise<string> {
  if (!isMovementType(type)) {
    throw new Error("Tipul de mișcare este invalid.");
  }

  return allocateDocumentId(
    getMovementCounterId(type),
    MOVEMENT_TYPES[type].prefix,
    session,
  );
}
