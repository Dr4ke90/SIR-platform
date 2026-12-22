import "server-only";

import type { ClientSession } from "mongoose";

import { can, device } from "@/features/permissions/policy";

import {
  check,
  type Actor,
} from "@/features/stockrooms/server/services/stockroomService";

import {
  assets,
  record,
  verifyAssignmentModePersistence,
} from "@/features/equipment/server/repositories/equipmentCustodyRepo";

import { validateSetAssignmentMode } from "@/features/equipment/server/validators/validateSetAssignmentMode";

import { canSetBulkAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";

import { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

import { getFieldChanges } from "@/features/logs/server/utils/getFieldChanges";

import {
  generateOperationId,
  logManyChanges,
} from "@/features/logs/server/service/changeLogService";

import type { CreateChangeLogInput } from "@/features/logs/types/changeLog.type";

import type { SetAssignmentModeResponse } from "@/features/equipment/types/setAssignmentMode.type";

import type { StockHistoryAction } from "@/features/equipment/types/equipmentAssignment.type";

// Stabilim modul de alocare pentru echipamentele atribuite
// anterior introducerii sistemului de alocare mobilă și fixă.
export async function setAssignmentMode(
  actor: Actor,
  body: unknown,
  session: ClientSession,
): Promise<SetAssignmentModeResponse> {
  // Toate actualizările trebuie executate în aceeași tranzacție.
  if (!session?.inTransaction()) {
    throw new Error(
      "Stabilirea modului de alocare necesită o tranzacție activă.",
    );
  }

  // Clasificarea inițială este rezervată administratorilor.
  check(
    actor.role === "admin",
    "Doar administratorul poate stabili modul de alocare.",
  );

  // Validăm și normalizăm datele primite.
  const { equipmentIds, assignmentMode, reason } =
    validateSetAssignmentMode(body);

  // Încărcăm toate echipamentele printr-o singură interogare.
  const items = await assets(equipmentIds, session);

  // Verificăm dacă au fost găsite toate echipamentele solicitate.
  const foundIds = new Set(items.map((item) => item.id));

  check(
    items.length === equipmentIds.length &&
      equipmentIds.every((id) => foundIds.has(id)),
    "Unul sau mai multe echipamente nu au fost găsite.",
  );

  // Verificăm drepturile de editare pentru fiecare categorie.
  check(
    items.every((item) => can(actor, device(item), "edit")),
    "Nu ai dreptul să modifici toate echipamentele selectate.",
  );

  // Verificăm eligibilitatea întregului lot înainte de actualizare.
  check(
    canSetBulkAssignmentMode(items),
    "Unul sau mai multe echipamente nu mai sunt eligibile pentru stabilirea modului de alocare.",
  );

  // Toate echipamentele din lot împart același identificator
  // și aceeași dată a operațiunii.
  const operationId = generateOperationId();

  const at = new Date();

  const action: StockHistoryAction = "Stabilire mod de alocare";

  // Colectăm modificările pentru înregistrarea în masă.
  const logs: CreateChangeLogInput[] = [];

  // Actualizăm secvențial echipamentele deoarece operațiunile
  // folosesc aceeași sesiune tranzacțională MongoDB.
  for (const item of items) {
    // Modificăm exclusiv modul de alocare și autorul actualizării.
    const values = {
      assignmentMode,
      updatedBy: actor.id,
    };

    // Identificăm modificările efective ale proprietăților.
    const changes = getFieldChanges<Record<string, unknown>>(
      { ...item },
      values,
      EQUIPMENT_TRACKED_FIELDS,
    );

    check(changes.length > 0, "Nu există modificări de salvat.");

    // Construim evenimentul din istoricul operațional.
    const event = {
      operationId,
      at,
      actor: actor.id,
      action,
      assignmentMode,
      reason,
      employee: item.custodianId,
      project: item.projectId,
      departmentId: item.departmentId,
      locationId: item.locationId,
    };

    // Actualizăm echipamentul și adăugăm evenimentul în istoric.
    const result = await record(item.id, values, event, session);

    check(
      result.matchedCount === 1 && result.modifiedCount === 1,
      "Actualizarea echipamentului a eșuat.",
    );

    // Pregătim înregistrarea individuală din change_logs.
    logs.push({
      operationId,
      entityType: "equipment",
      entityId: item.id,
      userId: actor.id,
      changes,
    });
  }

  // Verificăm dacă toate proprietățile au fost salvate efectiv
  // atât în echipamente, cât și în istoricul operațional.
  const persisted = await verifyAssignmentModePersistence(
    equipmentIds,
    assignmentMode,
    operationId,
    actor.id,
    session,
  );

  // Oprim tranzacția dacă cel puțin un echipament
  // nu conține modificările așteptate.
  if (!persisted) {
    throw new Error("Verificarea persistenței modului de alocare a eșuat.");
  }

  // Salvăm toate logurile în cadrul aceleiași tranzacții.
  await logManyChanges(logs, session);

  // Returnăm rezultatul operațiunii către client.
  return {
    success: true,
    updatedCount: items.length,
  };
}
