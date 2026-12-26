import "server-only";

import { can, type Access } from "@/features/permissions/policy";

import type {
  StockHistoryEntry,
  StockHistoryItem,
} from "@/features/equipment/types/equipmentAssignment.type";

// Verificăm accesul la documentul asociat operațiunii.
function canViewDocument(user: Access, action: string): boolean {
  switch (action) {
    case "Recepție":
      return can(user, "entries", "view");

    case "Predare":
      return can(user, "handovers", "view");

    case "Retur":
      return can(user, "returns", "view");

    default:
      return false;
  }
}

// Pregătim istoricul operațional pentru răspunsul API.
// Accesul la echipament trebuie verificat înainte de apel.
export function serializeStockHistory(
  history: StockHistoryEntry[] | undefined,
  user: Access,
): StockHistoryItem[] {
  // Evităm procesarea unui istoric inexistent.
  if (!history?.length) return [];

  // Calculăm o singură dată permisiunile asociate.
  const canViewEmployees = can(user, "employees", "view");

  const canViewProjects = can(user, "projects", "view");

  return history.map((event) => {
    const documentAllowed = canViewDocument(user, event.action);

    return {
      // Informații generale despre operațiune.
      _id: event._id,
      at: event.at,
      action: event.action,
      actorName: event.actorName ?? null,

      // Modul de alocare înregistrat la momentul operațiunii.
      assignmentMode: event.assignmentMode,

      // Tranziția dintre statusuri.
      from: event.from,
      to: event.to,

      // Departamentul proprietar la momentul operațiunii.
      ownerDepartmentId: event.ownerDepartmentId,

      // Informații despre gestiune.
      stockroomId: event.stockroomId,
      departmentId: event.departmentId,
      locationId: event.locationId,

      // Informații despre angajat și proiect.
      employee: canViewEmployees ? event.employee : undefined,

      project: canViewProjects ? event.project : undefined,

      // Documentul asociat operațiunii.
      documentId: documentAllowed ? event.documentId : undefined,

      // Motivele asociate documentelor respectă
      // permisiunile modulului din care provin.
      reason: event.documentId && !documentAllowed ? undefined : event.reason,
    };
  });
}
