import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import { can, type Access } from "@/features/permissions/policy";

// Construim filtrul MongoDB pentru echipamentele pe care
// utilizatorul are dreptul să le vizualizeze.
export function buildEquipmentPermissionFilter(
  user: Access | null,
): QueryFilter<StoredEquipment> {
  // Reutilizăm politica centralizată de autorizare.
  const canViewEquipment = can(user, "equipment", "view");
  const canViewPhones = can(user, "phones", "view");
  const canViewTablets = can(user, "tablets", "view");

  // Utilizatorul are acces la toate categoriile inventarului.
  if (canViewEquipment && canViewPhones && canViewTablets) {
    return {};
  }

  // Un utilizator fără permisiuni nu poate primi echipamente.
  if (!canViewEquipment && !canViewPhones && !canViewTablets) {
    return {
      id: { $in: [] },
    };
  }

  // Identificăm telefoanele conform regulilor din device().
  const phoneFilter: QueryFilter<StoredEquipment> = {
    $or: [
      { type: "Telefon" },
      { category: "Telefoane" },
      { id: { $regex: "^CTM" } },
    ],
  };

  // Identificăm tabletele conform regulilor din device().
  const tabletFilter: QueryFilter<StoredEquipment> = {
    $or: [
      { type: "Tableta" },
      { category: "Tablete" },
      { id: { $regex: "^CTB" } },
    ],
  };

  const conditions: QueryFilter<StoredEquipment>[] = [];

  // Telefoanele au prioritate în clasificarea dispozitivelor.
  if (canViewPhones) {
    conditions.push(phoneFilter);
  }

  // Excludem telefoanele din categoria tabletelor pentru
  // a respecta ordinea verificărilor din politica de acces.
  if (canViewTablets) {
    conditions.push({
      $and: [
        tabletFilter,
        {
          $nor: [phoneFilter],
        },
      ],
    });
  }

  // Echipamentele generale exclud telefoanele și tabletele.
  if (canViewEquipment) {
    conditions.push({
      $nor: [phoneFilter, tabletFilter],
    });
  }

  // Evităm un operator suplimentar pentru o singură condiție.
  if (conditions.length === 1) {
    return conditions[0];
  }

  // Utilizatorul poate avea acces la mai multe categorii.
  return {
    $or: conditions,
  };
}
