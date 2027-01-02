import "server-only";

import type { ClientSession } from "mongoose";

import type { Actor } from "@/features/stockrooms/server/services/stockroomService";

import type { CreateHandoverInput } from "@/features/movements/types/createMovement.type";

import {
  resolveHandoverSender,
  resolveEmployeeDestination,
  resolveMovementStockrooms,
} from "@/features/movements/server/services/movementParticipant.service";

import {
  resolveEligibleMovementEquipment,
  validateMovementEquipmentSource,
} from "@/features/movements/server/services/movementEquipment.service";
import { can, device } from "@/features/permissions/policy";

import { MovementError } from "@/features/movements/server/errors/MovementError";

import { buildEmployeeMovementParty } from "@/features/movements/server/builders/buildEmployeeMovementParty";

import { buildHandoverMovementItem } from "@/features/movements/server/builders/buildHandoverMovementItem";

// Pregătim informațiile necesare procesului-verbal de predare.
// Toate citirile folosesc aceeași sesiune tranzacțională.
export async function prepareHandover(
  input: CreateHandoverInput,
  actor: Actor & { employeeId?: string | null },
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

  // Administratorul poate efectua predări în numele altor angajați.
  const isAdmin = actor.role === "admin";

  // Utilizatorii obișnuiți pot preda exclusiv în nume propriu.
  const senderId = isAdmin ? input.source.employeeId : actor.employeeId?.trim();

  // Verificăm asocierea contului cu un angajat.
  if (!senderId) {
    throw new MovementError(
      "Contul tău nu este asociat unui angajat. Contactează administratorul.",
      403,
    );
  }

  // Prevenim modificarea neautorizată a predătorului prin API.
  if (!isAdmin && input.source.employeeId !== senderId) {
    throw new MovementError(
      "Poți efectua predări doar în nume propriu.",
      403,
      "source.employeeId",
    );
  }

  // Verificăm existența și starea activă a angajatului.
  const sender = await resolveHandoverSender(senderId, session);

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

  validateMovementEquipmentSource(input, equipment);

  // Identificăm și autorizăm toate gestiunile implicate.
  // Respingem întreaga operațiune dacă utilizatorul
  // nu are acces la una dintre acestea.
  const stockroomNames = await resolveMovementStockrooms(
    actor,
    equipment,
    session,
  );

  const source = buildEmployeeMovementParty(sender, null);

  const destination = buildEmployeeMovementParty(employee, project);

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
