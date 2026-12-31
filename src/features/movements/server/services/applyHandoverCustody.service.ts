import "server-only";

import type { ClientSession } from "mongoose";

import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { HandoverMovement } from "@/features/movements/types/movement.type";

import {
  record,
  verifyHandoverPersistence,
} from "@/features/equipment/server/repositories/equipmentCustodyRepo";
import type { HandoverMovementItem } from "@/features/movements/types/movementItem.type";
import { buildHandoverCustodyChange } from "@/features/movements/server/builders/buildHandoverCustodyChange";

import { logManyChanges } from "@/features/logs/server/service/changeLogService";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Aplicăm modificările de custodie pentru toate echipamentele
// incluse în procesul-verbal de predare.
export async function applyHandoverCustody(
  document: HandoverMovement,
  equipment: readonly CustodyEquipment[],
  session: ClientSession,
): Promise<void> {
  // Operațiunea trebuie executată obligatoriu
  // în cadrul unei tranzacții active.
  if (!session.inTransaction()) {
    throw new MovementError(
      "Actualizarea custodiei necesită o tranzacție activă.",
      500,
    );
  }

  // Verificăm corespondența dintre articolele documentului
  // și echipamentele identificate anterior.
  if (equipment.length === 0 || equipment.length !== document.items.length) {
    throw new MovementError(
      "Lista echipamentelor nu corespunde procesului-verbal.",
      409,
      "items",
    );
  }

  const projectId = document.destination.projectId;

  if (!projectId) {
    throw new MovementError(
      "Proiectul de destinație este obligatoriu.",
      400,
      "destination.projectId",
    );
  }

  // Prevenim actualizarea multiplă a aceluiași echipament.
  const equipmentIds = equipment.map((item) => item.id);

  if (new Set(equipmentIds).size !== equipmentIds.length) {
    throw new MovementError(
      "Lista conține echipamente duplicate.",
      409,
      "items",
    );
  }

  // Construim toate modificările înainte de prima scriere.
  // O eroare de validare oprește întregul lot.
  const updates = document.items.map((item, index) => {
    const change = buildHandoverCustodyChange(equipment[index], item, document);

    return {
      equipmentId: item.equipmentId,
      ...change,
    };
  });

  // Grupăm articolele după gestiunea individuală
  // înregistrată în snapshotul procesului-verbal.
  const itemsByStockroom = new Map<string, HandoverMovementItem[]>();

  for (const item of document.items) {
    const stockroomId = item.snapshot.stockroomId?.trim();

    // Fiecare echipament predat trebuie să aparțină unei gestiuni.
    if (!stockroomId) {
      throw new MovementError(
        "Gestiunea echipamentului lipsește din procesul-verbal.",
        409,
        "items",
      );
    }

    const group = itemsByStockroom.get(stockroomId);

    if (group) {
      group.push(item);
    } else {
      itemsByStockroom.set(stockroomId, [item]);
    }
  }

  // Actualizăm secvențial echipamentele folosind
  // aceeași sesiune tranzacțională MongoDB.
  for (const update of updates) {
    const result = await record(
      update.equipmentId,
      update.values,
      update.event,
      session,
      document.id,
    );

    // Verificăm dacă documentul a fost identificat
    // și modificat efectiv.
    if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
      throw new MovementError(
        `Actualizarea echipamentului ${update.equipmentId} a eșuat.`,
        409,
        "items",
      );
    }
  }

  // Verificăm individual fiecare gestiune implicată în predare.
  // Folosim operații secvențiale în aceeași tranzacție.
  for (const [stockroomId, items] of itemsByStockroom) {
    const persisted = await verifyHandoverPersistence(
      items,
      stockroomId,
      document.destination.employeeId,
      projectId,
      document.id,
      document.operationId,
      document.createdBy,
      session,
    );

    // O singură gestiune cu persistență incompletă
    // determină respingerea întregii operațiuni.
    if (!persisted) {
      throw new MovementError(
        "Modificările de custodie nu au fost salvate integral.",
        409,
        "items",
      );
    }
  }

  // Salvăm centralizat logurile numai după confirmarea
  // persistenței tuturor echipamentelor.
  const logs = updates.map((update) => update.log);

  await logManyChanges(logs, session);
}
