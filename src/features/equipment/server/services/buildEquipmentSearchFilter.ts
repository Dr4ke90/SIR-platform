import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import { EQUIPMENT_GLOBAL_SEARCH_CONFIG } from "@/features/equipment/constants/equipmentSearch.constants";
import type { Access } from "@/features/permissions/policy";
import { buildEquipmentGlobalSearchFilter } from "@/features/equipment/server/filters/buildEquipmentGlobalSearchFilter";

import { resolveEquipmentGlobalSearchRelations } from "@/features/equipment/server/services/resolveEquipmentGlobalSearchRelations";

import { buildEquipmentGlobalRelationFilter } from "@/features/equipment/server/services/buildEquipmentGlobalRelationFilter";

// Construim filtrul complet pentru căutarea globală
// în proprietățile echipamentului și entitățile asociate.
export async function buildEquipmentSearchFilter(
  user: Access,
  search?: string,
): Promise<QueryFilter<StoredEquipment>> {
  const normalizedSearch = search?.trim();

  // Evităm construirea filtrelor și interogarea repository-urilor
  // pentru căutări inactive sau prea scurte.
  if (
    !normalizedSearch ||
    normalizedSearch.length < EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH
  ) {
    return {};
  }

  // Construim condițiile pentru proprietățile directe
  // ale echipamentului.
  const directFilter = buildEquipmentGlobalSearchFilter(normalizedSearch);

  // Rezolvăm relațiile folosind permisiunile utilizatorului autentificat.
  const resolvedRelations = await resolveEquipmentGlobalSearchRelations(
    user,
    normalizedSearch,
  );

  // Construim condițiile MongoDB pentru relațiile identificate.
  const relationConditions =
    await buildEquipmentGlobalRelationFilter(resolvedRelations);

  // Dacă nu există corespondențe relaționale, reutilizăm
  // filtrul proprietăților directe.
  if (relationConditions.length === 0) {
    return directFilter;
  }

  // Combinăm toate condițiile într-o singură căutare globală.
  // Este suficientă îndeplinirea oricăreia dintre condiții.
  return {
    $or: [...(directFilter.$or ?? []), ...relationConditions],
  };
}
