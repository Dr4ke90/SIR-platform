import "server-only";

import {
  can,
  device,
  inventory,
  type Access,
} from "@/features/permissions/policy";

import { readEquipmentById } from "@/features/equipment/server/services/equipmentService";

import type { ChangeLogEntity } from "@/features/logs/types/changeLog.type";

// Verificăm accesul la istoricul unui echipament.
async function canViewEquipmentLogs(
  user: Access,
  entityId: string,
): Promise<boolean> {
  // Evităm citirea echipamentului dacă utilizatorul
  // nu are acces la nicio categorie din inventar.
  const hasInventoryAccess = inventory.some((resource) =>
    can(user, resource, "view"),
  );

  if (!hasInventoryAccess) return false;

  // Identificăm echipamentul și categoria sa reală.
  const equipment = await readEquipmentById(entityId);

  if (!equipment) return false;

  // Verificăm permisiunea specifică echipamentului.
  return can(user, device(equipment), "view");
}

// Centralizăm regulile de acces la istoricul modificărilor.
export async function canViewChangeLogs(
  user: Access,
  entityType: ChangeLogEntity,
  entityId: string,
): Promise<boolean> {
  switch (entityType) {
    case "equipment":
      return canViewEquipmentLogs(user, entityId);

    // Activăm fiecare entitate după implementarea
    // regulilor specifice de acces la istoricul său.
    case "employee":
    case "project":
    case "department":
    case "location":
    case "stockroom":
      return false;

    // Refuzăm implicit orice entitate necunoscută.
    default:
      return false;
  }
}
