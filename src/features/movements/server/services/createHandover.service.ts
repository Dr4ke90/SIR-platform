import "server-only";

import mongoose from "mongoose";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { CreateHandoverInput } from "@/features/movements/types/createMovement.type";

import { generateOperationId } from "@/features/logs/server/service/changeLogService";

import { createMovement } from "@/features/movements/server/repositories/movement.repository";

import { buildHandoverDocument } from "@/features/movements/server/services/buildHandoverDocument.service";

import { applyHandoverCustody } from "@/features/movements/server/services/applyHandoverCustody.service";

// Creăm procesul-verbal de predare și actualizăm
// custodia echipamentelor într-o singură tranzacție.
export async function createHandover(
  input: CreateHandoverInput,
  actor: Actor & { name: string },
) {
  // Generăm un identificator unic pentru întreaga operațiune.
  // Îl păstrăm inclusiv în cazul reluării tranzacției.
  const operationId = generateOperationId();

  // Deschidem sesiunea MongoDB.
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      // Validăm participanții, permisiunile și echipamentele.
      // Construim documentul și alocăm numărul definitiv.
      const { document, equipment } = await buildHandoverDocument(
        input,
        actor,
        operationId,
        session,
      );

      // Salvăm procesul-verbal în colecția movements.
      await createMovement(document, session);

      // Actualizăm custodia echipamentelor, referințele
      // documentului, istoricul și logurile centralizate.
      await applyHandoverCustody(document, equipment, session);

      // Returnăm exclusiv informațiile necesare interfeței.
      return {
        id: document.id,
        type: document.type,
        date: document.date,
        operationId: document.operationId,
        equipmentCount: document.items.length,
      };
    });
  } finally {
    // Închidem sesiunea indiferent de rezultatul operațiunii.
    await session.endSession();
  }
}
