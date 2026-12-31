import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { HandoverMovement } from "@/features/movements/types/movement.type";

import type { HandoverMovementItem } from "@/features/movements/types/movementItem.type";

import type { CreateChangeLogInput } from "@/features/logs/types/changeLog.type";

import { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

import { assign } from "@/features/equipment/utils/custodyRules";

import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";

import { getFieldChanges } from "@/features/logs/server/utils/getFieldChanges";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Construim modificările de custodie, evenimentul istoric
// și logul individual al unui echipament predat.
export function buildHandoverCustodyChange(
  equipment: CustodyEquipment,
  item: HandoverMovementItem,
  document: HandoverMovement,
) {
  // Verificăm corespondența dintre echipamentul original
  // și articolul inclus în procesul-verbal.
  if (equipment.id !== item.equipmentId) {
    throw new MovementError(
      "Echipamentul nu corespunde articolului din document.",
      409,
      "items",
    );
  }

  // Identificăm gestiunea permanentă a echipamentului.
  const stockroomId = equipment.stockroomId?.trim();

  // Predarea necesită o gestiune validă.
  if (!stockroomId) {
    throw new MovementError(
      "Echipamentul nu aparține unei gestiuni.",
      409,
      "items",
    );
  }

  // Prevenim modificarea gestiunii prin procesul-verbal de predare.
  if (stockroomId !== item.snapshot.stockroomId) {
    throw new MovementError(
      "Gestiunea echipamentului nu corespunde documentului.",
      409,
      "items",
    );
  }

  const employeeId = document.destination.employeeId;
  const projectId = document.destination.projectId;

  // Orice predare necesită asocierea unui proiect.
  if (!projectId) {
    throw new MovementError(
      "Proiectul de destinație este obligatoriu.",
      400,
      "destination.projectId",
    );
  }

  // Construim proprietățile care vor fi actualizate
  // în documentul echipamentului.
  const values = {
    ...assign(
      stockroomId,
      employeeId,
      projectId,
      null,
      null,
      item.assignmentMode,
    ),

    updatedBy: document.createdBy,
  };

  // Identificăm exclusiv modificările efective.
  const changes = getFieldChanges<Record<string, unknown>>(
    { ...equipment },
    values,
    EQUIPMENT_TRACKED_FIELDS,
  );

  // Prevenim înregistrarea unei operațiuni fără modificări.
  if (changes.length === 0) {
    throw new MovementError(
      "Nu există modificări de custodie pentru echipament.",
      409,
      "items",
    );
  }

  // Construim evenimentul din istoricul gestiunii.
  const event = {
    operationId: document.operationId,
    documentId: document.id,

    at: document.date,
    actor: document.createdBy,

    action: "Predare",

    from: stockLabel(equipment),
    to: values.stockStatus,

    stockroomId,
    ownerDepartmentId: equipment.ownerDepartmentId ?? undefined,

    employee: employeeId,
    project: projectId,

    assignmentMode: item.assignmentMode,
  };

  // Construim logul centralizat al modificărilor.
  const log: CreateChangeLogInput = {
    operationId: document.operationId,

    entityType: "equipment",
    entityId: equipment.id,

    userId: document.createdBy,

    changes,
  };

  return {
    values,
    event,
    log,
  };
}
