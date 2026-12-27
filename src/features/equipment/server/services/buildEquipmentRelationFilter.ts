import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";
import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

import { buildEquipmentRelationIdFilter } from "@/features/equipment/server/filters/buildEquipmentRelationIdFilter";
import { buildEquipmentResolvedRelationFilter } from "@/features/equipment/server/filters/buildEquipmentResolvedRelationFilter";
import { buildEquipmentPlacementFilter } from "@/features/equipment/server/filters/buildEquipmentPlacementFilter";

import { resolveEquipmentRelationFilters } from "@/features/equipment/server/services/resolveEquipmentRelationFilters";

import { getStockroomPlacements } from "@/features/stockrooms/server/repositories/stockroomRepo";

// Combinăm identificatorul selectat direct cu identificatorii
// obținuți prin căutarea după denumire.
function intersectPlacementIds(
  directId?: string,
  resolvedIds?: string[],
): string[] | undefined {
  // Nu există un identificator selectat direct.
  if (!directId) {
    return resolvedIds;
  }

  // Filtrarea se realizează exclusiv după identificator.
  if (resolvedIds === undefined) {
    return [directId];
  }

  // Ambele criterii trebuie îndeplinite simultan.
  return resolvedIds.includes(directId) ? [directId] : [];
}

// Construim filtrul MongoDB complet pentru entitățile asociate.
// null indică faptul că filtrele active nu pot produce rezultate.
export async function buildEquipmentRelationFilter(
  filters: EquipmentFilters = {},
): Promise<QueryFilter<StoredEquipment> | null> {
  const conditions: QueryFilter<StoredEquipment>[] = [];

  // Construim filtrele bazate pe identificatorii direcți.
  const directFilter = buildEquipmentRelationIdFilter(filters);

  if (Object.keys(directFilter).length > 0) {
    conditions.push(directFilter);
  }

  // Rezolvăm denumirile entităților asociate în identificatori.
  const resolved = await resolveEquipmentRelationFilters(filters);

  // Oprim procesarea dacă un filtru activ nu are rezultate.
  if (!resolved.hasMatches) {
    return null;
  }

  // Construim condițiile pentru relațiile directe rezolvate.
  const resolvedFilter = buildEquipmentResolvedRelationFilter(resolved.filters);

  if (Object.keys(resolvedFilter).length > 0) {
    conditions.push(resolvedFilter);
  }

  // Combinăm filtrele după ID și denumire pentru
  // departamentul operațional și locație.
  const departmentIds = intersectPlacementIds(
    filters.departmentId,
    resolved.filters.departmentIds,
  );

  const locationIds = intersectPlacementIds(
    filters.locationId,
    resolved.filters.locationIds,
  );

  // Evităm interogarea gestiunilor pentru criterii incompatibile.
  if (departmentIds?.length === 0 || locationIds?.length === 0) {
    return null;
  }

  // Citim gestiunile doar când trebuie să determinăm
  // departamentul operațional sau locația echipamentului.
  if (departmentIds !== undefined || locationIds !== undefined) {
    const stockrooms = await getStockroomPlacements();

    const placementFilter = buildEquipmentPlacementFilter({
      departmentIds,
      locationIds,
      stockrooms,
    });

    conditions.push(placementFilter);
  }

  // Nu există restricții relaționale.
  if (conditions.length === 0) {
    return {};
  }

  // Evităm introducerea inutilă a operatorului $and.
  if (conditions.length === 1) {
    return conditions[0];
  }

  // Combinăm condițiile fără suprascrierea proprietăților comune.
  return {
    $and: conditions,
  };
}
