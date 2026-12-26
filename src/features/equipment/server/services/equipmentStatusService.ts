import type { ClientSession } from "mongoose";

import { can, device } from "@/features/permissions/policy";

import { inStock, validChange } from "../../utils/custodyRules";
import { resolveOwnerDepartment } from "@/features/equipment/utils/resolveOwnerDepartment";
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

  // Declararea pierderii unui echipament.
  if (next === "Pierdut") {
    return "Declarare pierdere";
  }

  // Recuperarea unui echipament declarat anterior pierdut.
  if (current === "Pierdut") {
    return "Recuperare echipament";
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
// în istoricul gestiunii și în sistemul centralizat de logs.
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

  // Încărcăm inclusiv istoricul statusurilor pentru a putea
  // determina statusul anterior declarării pierderii.
  const [item] = await assets([id], session, true);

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

  // Identificăm operațiunile asociate pierderii.
  const isLoss = status === "Pierdut";
  const isRecovery = current === "Pierdut";

  // Verificăm dacă echipamentul se află în custodia unui angajat.
  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  // Identificăm gestiunea responsabilă de operațiune.
  let authorizedRoomId: string | undefined;

  // Păstrăm proprietarul existent pentru operațiunile obișnuite.
  let ownerDepartmentId = item.ownerDepartmentId ?? undefined;

  if (initialize) {
    // Identificăm gestiunea autorizată pentru preluarea inițială.
    const room = await managedRoom(actor, body.stockroomId, session);

    authorizedRoomId = room.id;

    // Transmitem identificatorul echipamentului pentru a putea
    // identifica articolul în cazul unui conflict patrimonial.
    ownerDepartmentId = resolveOwnerDepartment(
      room,
      item.ownerDepartmentId,
      item.id,
    );
  } else if ((isLoss || isRecovery) && hasCustodian) {
    // Pentru echipamentele atribuite verificăm drepturile
    // asupra gestiunii din care au fost predate.
    if (item.originRoomId) {
      const room = await managedRoom(actor, item.originRoomId, session);

      authorizedRoomId = room.id;
    } else {
      // Echipamentele istorice fără gestiune de origine
      // pot fi gestionate exclusiv de administrator.
      check(
        actor.role === "admin",
        "Echipamentul nu are o gestiune de origine. Contactează administratorul.",
      );
    }
  } else {
    // Pentru echipamentele din stoc verificăm gestiunea curentă.
    const room = await managedRoom(actor, item.stockroomId, session);

    authorizedRoomId = room.id;
  }

  // Generăm identificatorul comun al operațiunii.
  const operationId = generateOperationId();

  // Determinăm acțiunea corespunzătoare istoricului.
  const action = getStatusHistoryAction(current, status);

  // Modificăm custodia exclusiv la preluarea inițială.
  // Pierderea și recuperarea păstrează toate asocierile existente.
  const assignment =
    initialize && authorizedRoomId
      ? inStock(authorizedRoomId, status === "Defect")
      : {};

  // Actualizăm proprietarul exclusiv la preluarea inițială.
  // Celelalte operațiuni păstrează apartenența patrimonială.
  const values = {
    ...assignment,

    ...(initialize && {
      ownerDepartmentId,
    }),

    stockStatus: status,
    updatedBy: actor.id,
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

    // Păstrăm gestiunea asociată operațiunii, dacă există.
    stockroomId: authorizedRoomId,

    // Memorăm proprietarul existent la momentul operațiunii.
    ownerDepartmentId,

    // Memorăm contextul echipamentului la declararea
    // pierderii și la recuperarea acestuia.
    ...((isLoss || isRecovery) && {
      employee: hasCustodian ? item.custodianId : undefined,
      project: item.projectId ?? undefined,
      departmentId: item.departmentId ?? undefined,
      locationId: item.locationId ?? undefined,
      assignmentMode: item.assignmentMode ?? undefined,
    }),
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
