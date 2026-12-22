import type { ClientSession } from "mongoose";

import { can, device } from "@/features/permissions/policy";

import { inStock, validChange } from "../../utils/custodyRules";

import {
  stockLabel,
  type StockStatus,
  type StockHistoryAction,
} from "../../types/equipmentAssignment.type";

import { assets, record } from "../repositories/equipmentCustodyRepo";

import {
  check,
  field,
  managedRoom,
  type Actor,
} from "@/features/stockrooms/server/services/stockroomService";

import { append } from "./equipmentCustodyService";

import { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

import { getFieldChanges } from "@/features/logs/server/utils/getFieldChanges";

import {
  generateOperationId,
  logChanges,
} from "@/features/logs/server/service/changeLogService";

// Determinăm acțiunea care va fi afișată în istoricul echipamentului.
function getStatusHistoryAction(
  current: StockStatus | "Neclasificat",
  next: StockStatus,
): StockHistoryAction {
  // Preluarea inițială a echipamentelor istorice.
  if (current === "Neclasificat") {
    return "Preluare în gestiune";
  }

  // Marcarea echipamentului pentru următoarea casare.
  if (next === "De casat") {
    return "Propunere pentru casare";
  }

  // Retragerea echipamentului de pe lista de casare.
  if (current === "De casat") {
    return "Anulare propunere de casare";
  }

  return "Schimbare status";
}

// Modificăm statusul echipamentului și înregistrăm operațiunea
// în istoric, notițe și sistemul centralizat de logs.
export async function changeStatus(
  actor: Actor,
  id: string,
  body: Record<string, unknown>,
  session: ClientSession,
): Promise<void> {
  // Schimbarea statusului, istoricul și logurile trebuie
  // salvate în cadrul aceleiași tranzacții MongoDB.
  if (!session?.inTransaction()) {
    throw new Error("Schimbarea statusului necesită o tranzacție activă.");
  }

  // Citim echipamentul în cadrul tranzacției curente.
  const [item] = await assets([id], session);

  // Verificăm existența echipamentului și drepturile operatorului.
  check(
    item && can(actor, device(item), "edit"),
    "Echipamentul nu există sau nu ai dreptul să îl modifici.",
  );

  // Validăm justificarea operațiunii.
  const reason = field(body.reason, 500);

  // Determinăm statusul actual al echipamentului.
  const current = stockLabel(item);

  const initialize = current === "Neclasificat";

  // Clasificarea inițială este rezervată administratorilor.
  if (initialize) {
    check(
      actor.role === "admin",
      "Doar administratorul poate clasifica articolele vechi.",
    );
  }

  // Verificăm dacă tranziția manuală este permisă.
  check(
    validChange(item, body.status, reason),
    "Schimbare de status nepermisă.",
  );

  const status = body.status;

  // Identificăm gestiunea echipamentului.
  const roomId = initialize ? body.stockroomId : item.stockroomId;

  // Verificăm dreptul de administrare asupra gestiunii.
  const room = await managedRoom(actor, roomId, session);

  // Generăm identificatorul comun al operațiunii.
  const operationId = generateOperationId();

  // Determinăm acțiunea corespunzătoare istoricului.
  const action = getStatusHistoryAction(current, status);

  // Stabilim custodia doar la preluarea inițială în gestiune.
  const assignment = initialize ? inStock(room.id, status === "Defect") : {};

  // Pregătim proprietățile care vor fi actualizate.
  const values = {
    ...assignment,
    stockStatus: status,
    updatedBy: actor.id,
    notes: append(item.notes, status, reason),
  };

  // Comparăm proprietățile originale cu valorile pregătite
  // pentru actualizare.
  const changes = getFieldChanges<Record<string, unknown>>(
    { ...item },
    values,
    EQUIPMENT_TRACKED_FIELDS,
  );

  // Nu permitem salvarea unei operațiuni fără modificări.
  check(changes.length > 0, "Nu există modificări de salvat.");

  // Construim evenimentul din istoricul operațional.
  const event = {
    operationId,
    at: new Date(),
    actor: actor.id,
    action,
    reason,
    from: current,
    to: status,
    stockroomId: room.id,
  };

  // Actualizăm echipamentul și adăugăm evenimentul în istoric.
  const result = await record(id, values, event, session);

  check(result.matchedCount === 1, "Actualizarea echipamentului a eșuat.");

  // Înregistrăm modificările proprietăților în change_logs,
  // folosind aceeași tranzacție și același operationId.
  await logChanges(
    {
      operationId,
      entityType: "equipment",
      entityId: item.id,
      userId: actor.id,
      changes,
    },
    session,
  );
}
