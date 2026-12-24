import "server-only";

import type { ClientSession } from "mongoose";

import { can, device } from "@/features/permissions/policy";

import {
  check,
  managedRoom,
  type Actor,
} from "@/features/stockrooms/server/services/stockroomService";

import {
  assets,
  record,
  verifyStockroomAssignmentPersistence,
} from "@/features/equipment/server/repositories/equipmentCustodyRepo";

import { validateAssignStockroom } from "@/features/equipment/server/validators/validateAssignStockroom";

import { inStock, validChange } from "@/features/equipment/utils/custodyRules";

import {
  stockLabel,
  type StockHistoryAction,
} from "@/features/equipment/types/equipmentAssignment.type";

import { append } from "@/features/equipment/server/services/equipmentCustodyService";

import { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

import { getFieldChanges } from "@/features/logs/server/utils/getFieldChanges";

import {
  generateOperationId,
  logManyChanges,
} from "@/features/logs/server/service/changeLogService";

import type { CreateChangeLogInput } from "@/features/logs/types/changeLog.type";

import type { AssignStockroomResponse } from "@/features/equipment/types/assignStockroom.type";

// Preluăm unul sau mai multe echipamente neclasificate
// în gestiunea selectată de administrator.
export async function assignStockroom(
  actor: Actor,
  body: unknown,
  session: ClientSession,
): Promise<AssignStockroomResponse> {
  // Toate modificările trebuie executate în aceeași tranzacție.
  if (!session?.inTransaction()) {
    throw new Error("Preluarea în gestiune necesită o tranzacție activă.");
  }

  // Preluarea inițială a echipamentelor istorice
  // este rezervată administratorilor.
  check(
    actor.role === "admin",
    "Doar administratorul poate prelua echipamente neclasificate.",
  );

  // Validăm și normalizăm datele primite de la client.
  const { equipmentIds, stockroomId, status, reason } =
    validateAssignStockroom(body);

  // Verificăm existența gestiunii și dreptul de administrare.
  const room = await managedRoom(actor, stockroomId, session);

  // Încărcăm toate echipamentele printr-o singură interogare.
  const items = await assets(equipmentIds, session);

  // Verificăm existența tuturor echipamentelor solicitate.
  const foundIds = new Set(items.map((item) => item.id));

  check(
    items.length === equipmentIds.length &&
      equipmentIds.every((id) => foundIds.has(id)),
    "Unul sau mai multe echipamente nu au fost găsite sau au identificatori duplicați.",
  );

  // Verificăm drepturile de editare pentru fiecare categorie.
  check(
    items.every((item) => can(actor, device(item), "edit")),
    "Nu ai dreptul să modifici toate echipamentele selectate.",
  );

  // Verificăm eligibilitatea întregului lot înainte de actualizare.
  for (const item of items) {
    check(
      stockLabel(item) === "Neclasificat",
      `Echipamentul ${item.id} nu mai este neclasificat.`,
    );

    // Prevenim suprascrierea unei gestiuni existente.
    check(
      !item.stockroomId,
      `Echipamentul ${item.id} aparține deja unei gestiuni.`,
    );

    // Prevenim preluarea echipamentelor aflate la angajați.
    check(
      !item.custodianId || item.custodianId === "E0000",
      `Echipamentul ${item.id} este atribuit unui angajat.`,
    );

    // Reutilizăm regulile de schimbare a statusului.
    check(
      validChange(item, status, reason),
      `Echipamentul ${item.id} nu permite preluarea în gestiune.`,
    );
  }

  // Generăm un identificator comun pentru întreaga operațiune.
  const operationId = generateOperationId();

  // Toate evenimentele din lot vor avea aceeași dată.
  const at = new Date();

  const action: StockHistoryAction = "Preluare în gestiune";

  // Colectăm modificările pentru salvarea centralizată a logurilor.
  const logs: CreateChangeLogInput[] = [];

  // Actualizăm secvențial echipamentele în aceeași tranzacție.
  for (const item of items) {
    // Stabilim gestiunea și eliminăm referințele
    // corespunzătoare unei atribuiri anterioare.
    const assignment = inStock(room.id);

    // Normalizăm notițele echipamentelor istorice.
    // Acceptăm inclusiv listele goale din documentele vechi.
    const existingNotes: unknown = item.notes;

    check(
      existingNotes == null ||
        typeof existingNotes === "string" ||
        (Array.isArray(existingNotes) && existingNotes.length === 0),
      `Echipamentul ${item.id} conține notițe într-un format incompatibil.`,
    );

    const notes = typeof existingNotes === "string" ? existingNotes : "";

    // Pregătim valorile care vor fi salvate.
    const values = {
      ...assignment,
      stockStatus: status,
      updatedBy: actor.id,
      notes: append(notes, status, reason),
    };

    // Identificăm modificările efective ale proprietăților.
    const changes = getFieldChanges<Record<string, unknown>>(
      { ...item },
      values,
      EQUIPMENT_TRACKED_FIELDS,
    );

    check(
      changes.length > 0,
      `Nu există modificări de salvat pentru echipamentul ${item.id}.`,
    );

    // Construim evenimentul din istoricul operațional.
    const event = {
      operationId,
      at,
      actor: actor.id,
      action,
      reason,
      from: "Neclasificat",
      to: status,
      stockroomId: room.id,
    };

    // Actualizăm echipamentul și adăugăm evenimentul în istoric.
    const result = await record(item.id, values, event, session);

    check(
      result.matchedCount === 1 && result.modifiedCount === 1,
      `Actualizarea echipamentului ${item.id} a eșuat.`,
    );

    // Pregătim logul individual al echipamentului.
    logs.push({
      operationId,
      entityType: "equipment",
      entityId: item.id,
      userId: actor.id,
      changes,
    });
  }

  // Verificăm dacă modificările au fost salvate efectiv
  // pentru toate echipamentele din lot.
  const persisted = await verifyStockroomAssignmentPersistence(
    equipmentIds,
    room.id,
    operationId,
    actor.id,
    reason,
    session,
  );

  // Oprim tranzacția dacă verificarea persistenței eșuează.
  check(
    persisted,
    "Verificarea preluării în gestiune a eșuat. Operațiunea a fost anulată.",
  );

  // Salvăm toate logurile în aceeași tranzacție.
  await logManyChanges(logs, session);

  // Returnăm numărul real al echipamentelor actualizate.
  return {
    success: true,
    updatedCount: items.length,
  };
}
