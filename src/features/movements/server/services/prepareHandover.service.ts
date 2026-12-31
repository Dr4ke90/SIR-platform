import "server-only";

import type { ClientSession } from "mongoose";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { CreateHandoverInput } from "@/features/movements/types/createMovement.type";

import {
  resolveStockroom,
  resolveEmployeeDestination,
} from "@/features/movements/server/services/movementParticipant.service";

import {
  resolveEligibleMovementEquipment,
  validateMovementEquipmentSource,
} from "@/features/movements/server/services/movementEquipment.service";
import { can, device } from "@/features/permissions/policy";

import { MovementError } from "@/features/movements/server/errors/MovementError";
import { buildStockroomMovementParty } from "@/features/movements/server/builders/buildStockroomMovementParty";

import { buildEmployeeMovementParty } from "@/features/movements/server/builders/buildEmployeeMovementParty";

import { buildHandoverMovementItem } from "@/features/movements/server/builders/buildHandoverMovementItem";

// Pregătim informațiile necesare procesului-verbal de predare.
// Toate citirile folosesc aceeași sesiune tranzacțională.
export async function prepareHandover(
  input: CreateHandoverInput,
  actor: Actor,
  session: ClientSession,
) {
  // Verificăm dreptul operatorului de a crea
  // procese-verbale de predare.
  if (!can(actor, "handovers", "create")) {
    throw new MovementError(
      "Nu ai permisiunea de a crea procese-verbale de predare.",
      403,
    );
  }

  // Identificăm gestiunea sursă și verificăm
  // dreptul utilizatorului de a o administra.
  const stockroom = await resolveStockroom(
    actor,
    input.source.stockroomId,
    "source",
    session,
  );

  // Identificăm primitorul și verificăm
  // apartenența acestuia la proiectul selectat.
  const { employee, project } = await resolveEmployeeDestination(
    input.destination,
    session,
  );

  // Încărcăm echipamentele în ordinea din formular
  // și verificăm eligibilitatea întregului lot.
  const equipment = await resolveEligibleMovementEquipment(
    input.type,
    input.items,
    session,
  );

  // Verificăm dreptul de modificare pentru fiecare
  // categorie de echipamente inclusă în document.
  for (const [index, item] of equipment.entries()) {
    if (!can(actor, device(item), "edit")) {
      throw new MovementError(
        "Nu ai permisiunea de a preda această categorie de echipamente.",
        403,
        `items.${index}.equipmentId`,
      );
    }
  }

  // Verificăm dacă toate echipamentele aparțin
  // gestiunii sursă selectate.
  validateMovementEquipmentSource(input, equipment);

  // Construim participanții procesului-verbal.
  const source = buildStockroomMovementParty(stockroom);

  const destination = buildEmployeeMovementParty(employee, project);

  // Pregătim denumirile gestiunilor identificate
  // și autorizate în cadrul tranzacției.
  const stockroomNames = new Map<string, string>([
    [stockroom.id, stockroom.name],
  ]);

  // Construim articolele și păstrăm gestiunea fiecărui
  // echipament înainte de modificarea custodiei.
  const items = input.items.map((item, index) =>
    buildHandoverMovementItem(equipment[index], item, stockroomNames),
  );

  // Returnăm documentul pregătit și echipamentele originale
  // necesare actualizării custodiei și generării logurilor.
  return {
    document: {
      type: input.type,
      source,
      destination,
      items,
      notes: input.notes,
    },
    equipment,
  };
}
