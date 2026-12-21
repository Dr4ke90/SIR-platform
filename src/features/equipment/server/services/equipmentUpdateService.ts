import mongoose from "mongoose";

import * as equipmentRepo from "../repositories/equipmentRepo";

import { technicalFields } from "@/features/equipment/utils/receive";
import { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

import { getFieldChanges } from "@/features/logs/server/utils/getFieldChanges";

import {
  generateOperationId,
  logChanges,
} from "@/features/logs/server/service/changeLogService";

import { editable } from "@/features/permissions/server/deviceAccess";

import { device, type Access } from "@/features/permissions/policy";
import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

// Utilizatorul autentificat care efectuează modificarea.
type EquipmentActor = Access & {
  id: string;
};

// Resursele individuale care pot fi restricționate prin endpoint.
export type EquipmentResource = "equipment" | "phones" | "tablets";

// Erorile controlate ale operațiunii de actualizare.
export class EquipmentUpdateError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "EquipmentUpdateError";
  }
}

// Validăm și normalizăm proprietățile tehnice editabile.
function normalizeEquipmentData(
  data: Record<string, unknown>,
): Partial<StoredEquipment> {
  const fields = technicalFields(data);

  const normalized: Partial<StoredEquipment> = {};

  for (const [key, value] of Object.entries(fields)) {
    if (key === "price") {
      if (value === null || (typeof value === "string" && !value.trim())) {
        throw new EquipmentUpdateError("Prețul este obligatoriu.", 400);
      }

      const price = Number(value);

      if (!Number.isFinite(price)) {
        throw new EquipmentUpdateError("Preț invalid.", 400);
      }

      normalized.price = price;
      continue;
    }

    if (typeof value !== "string") {
      throw new EquipmentUpdateError(
        "Valoare invalidă pentru proprietatea modificată.",
        400,
      );
    }

    Object.assign(normalized, { [key]: value });
  }

  return normalized;
}

// Actualizăm echipamentul și înregistrăm modificările
// în cadrul aceleiași tranzacții MongoDB.
export async function updateEquipmentWithLogs(
  id: string,
  data: Record<string, unknown>,
  actor: EquipmentActor,
  expectedResource?: EquipmentResource,
) {
  const session = await mongoose.startSession();

  const operationId = generateOperationId();

  try {
    return await session.withTransaction(async () => {
      // Citim echipamentul original în interiorul tranzacției.
      const original = await equipmentRepo.getEquipmentById(id, session);

      if (!original) {
        throw new EquipmentUpdateError("Echipamentul nu a fost găsit.", 404);
      }

      // Verificăm dacă echipamentul aparține categoriei
      // pentru care a fost apelat endpoint-ul.
      if (expectedResource && device(original) !== expectedResource) {
        throw new EquipmentUpdateError(
          "Echipamentul nu a fost găsit în categoria solicitată.",
          404,
        );
      }

      // Verificăm permisiunile pentru categoria echipamentului.
      if (!editable(actor, original, data)) {
        throw new EquipmentUpdateError(
          "Nu ai permisiunea de a modifica acest echipament.",
          403,
        );
      }

      // Păstrăm exclusiv proprietățile tehnice permise.
      const normalizedData = normalizeEquipmentData(data);

      // Identificăm diferențele față de documentul original.
      const changes = getFieldChanges(
        original,
        normalizedData,
        EQUIPMENT_TRACKED_FIELDS,
      );

      // Evităm actualizarea documentului dacă nu există modificări.
      if (changes.length === 0) {
        return original;
      }

      // Salvăm proprietățile și autorul ultimei modificări.
      const updated = await equipmentRepo.updateEquipmentInTransaction(
        id,
        original.type,
        {
          ...normalizedData,
          updatedBy: actor.id,
        },
        session,
      );

      if (!updated) {
        throw new EquipmentUpdateError(
          "Actualizarea echipamentului a eșuat.",
          409,
        );
      }

      // Comparăm valorile efectiv persistate de Mongoose.
      const savedChanges = getFieldChanges(
        original,
        updated,
        EQUIPMENT_TRACKED_FIELDS,
      );

      // Nu permitem o actualizare fără modificări efective.
      if (savedChanges.length === 0) {
        throw new EquipmentUpdateError(
          "Modificările nu au putut fi aplicate.",
          400,
        );
      }

      // Înregistrăm istoricul în aceeași tranzacție.
      await logChanges(
        {
          operationId,
          entityType: "equipment",
          entityId: original.id,
          userId: actor.id,
          changes: savedChanges,
        },
        session,
      );

      return updated;
    });
  } finally {
    await session.endSession();
  }
}
