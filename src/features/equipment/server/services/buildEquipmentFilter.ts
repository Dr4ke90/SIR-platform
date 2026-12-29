import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { EquipmentQuery } from "@/features/equipment/types/equipmentQuery.type";

import { can, inventory, type Access } from "@/features/permissions/policy";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { validateEquipmentFilterAccess } from "@/features/equipment/server/validators/validateEquipmentFilterAccess";

import { buildEquipmentPermissionFilter } from "@/features/equipment/server/filters/buildEquipmentPermissionFilter";
import { buildEquipmentDirectFilter } from "@/features/equipment/server/filters/buildEquipmentDirectFilter";
import { buildEquipmentStatusFilter } from "@/features/equipment/server/filters/buildEquipmentStatusFilter";
import { buildEquipmentAssignmentFilter } from "@/features/equipment/server/filters/buildEquipmentAssignmentFilter";

import { buildEquipmentRelationFilter } from "@/features/equipment/server/services/buildEquipmentRelationFilter";
import { buildEquipmentSearchFilter } from "@/features/equipment/server/services/buildEquipmentSearchFilter";

// Construim filtrul MongoDB complet pentru inventar.
// Același filtru va fi utilizat pentru citirea echipamentelor
// și determinarea numărului total de rezultate.
//
// null indică faptul că filtrele active nu pot produce rezultate.
export async function buildEquipmentFilter(
  user: Access,
  query: Pick<EquipmentQuery, "filters" | "search">,
): Promise<QueryFilter<StoredEquipment> | null> {
  const { filters = {}, search } = query;

  // Verificăm accesul la cel puțin o categorie de inventar
  // înainte de executarea interogărilor relaționale.
  const hasInventoryAccess = inventory.some((resource) =>
    can(user, resource, "view"),
  );

  if (!hasInventoryAccess) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a vizualiza inventarul.",
      403,
    );
  }

  // Verificăm drepturile de utilizare a filtrelor protejate.
  validateEquipmentFilterAccess(user, filters);

  // Construim condițiile care nu necesită acces la MongoDB.
  const permissionFilter = buildEquipmentPermissionFilter(user);

  const directFilter = buildEquipmentDirectFilter(filters);

  const statusFilter = buildEquipmentStatusFilter(filters.stockStatus);

  const assignmentFilter = buildEquipmentAssignmentFilter(
    filters.assignmentMode,
  );

  // Rezolvăm filtrele relaționale individuale.
  const relationFilter = await buildEquipmentRelationFilter(filters);

  // Oprim procesarea dacă filtrele relaționale nu pot
  // produce rezultate, evitând inclusiv căutarea globală.
  if (relationFilter === null) {
    return null;
  }

  // Construim căutarea globală folosind permisiunile
  // utilizatorului autentificat.
  const searchFilter = await buildEquipmentSearchFilter(user, search);

  // Eliminăm condițiile goale pentru a simplifica
  // interogarea transmisă către MongoDB.
  const conditions: QueryFilter<StoredEquipment>[] = [
    permissionFilter,
    directFilter,
    statusFilter,
    assignmentFilter,
    relationFilter,
    searchFilter,
  ].filter((condition) => Object.keys(condition).length > 0);

  // Utilizatorul are acces complet și nu există filtre active.
  if (conditions.length === 0) {
    return {};
  }

  // Evităm un operator suplimentar pentru o singură condiție.
  if (conditions.length === 1) {
    return conditions[0];
  }

  // Combinăm toate restricțiile prin AND pentru a preveni
  // suprascrierea condițiilor și a regulilor de autorizare.
  return {
    $and: conditions,
  };
}
