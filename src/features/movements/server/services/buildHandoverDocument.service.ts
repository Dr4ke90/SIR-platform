import "server-only";

import type { ClientSession } from "mongoose";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { CreateHandoverInput } from "@/features/movements/types/createMovement.type";

import type { HandoverMovement } from "@/features/movements/types/movement.type";

import { prepareHandover } from "@/features/movements/server/services/prepareHandover.service";

import { allocateMovementId } from "@/features/movements/server/services/movementNumbering.service";

// Construim documentul complet de predare în cadrul
// tranzacției care va efectua salvarea.
export async function buildHandoverDocument(
  input: CreateHandoverInput,
  actor: Actor & { name: string },
  operationId: string,
  session: ClientSession,
) {
  // Verificăm participanții, eligibilitatea echipamentelor
  // și construim snapshot-urile documentului.
  const prepared = await prepareHandover(input, actor, session);

  // Alocăm numărul definitiv numai după finalizarea
  // verificărilor de business.
  const id = await allocateMovementId(input.type, session);

  // Folosim aceeași dată pentru întregul document.
  const now = new Date();

  // Construim procesul-verbal complet.
  const document: HandoverMovement = {
    ...prepared.document,

    id,
    operationId,
    date: now,

    // Identitatea operatorului provine din sesiunea verificată.
    createdBy: actor.id,
    createdByName: actor.name,

    // Documentul este în curs de creare.
    updatedBy: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    document,
    equipment: prepared.equipment,
  };
}
