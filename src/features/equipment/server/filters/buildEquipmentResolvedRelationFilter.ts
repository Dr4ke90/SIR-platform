import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { ResolvedEquipmentRelationFilters } from "@/features/equipment/types/equipmentRelationFilters.type";

// Construim condițiile MongoDB pentru relațiile directe
// ale echipamentelor, folosind identificatorii rezolvați anterior.
export function buildEquipmentResolvedRelationFilter(
  filters: ResolvedEquipmentRelationFilters = {},
): QueryFilter<StoredEquipment> {
  const filter: QueryFilter<StoredEquipment> = {};

  // Filtrăm echipamentele după responsabilii identificați.
  if (filters.custodianIds !== undefined) {
    filter.custodianId = {
      $in: filters.custodianIds,
    };
  }

  // Filtrăm echipamentele după proiectele identificate.
  if (filters.projectIds !== undefined) {
    filter.projectId = {
      $in: filters.projectIds,
    };
  }

  // Filtrăm echipamentele după gestiunile curente.
  if (filters.stockroomIds !== undefined) {
    filter.stockroomId = {
      $in: filters.stockroomIds,
    };
  }

  // Filtrăm echipamentele după departamentele proprietare.
  if (filters.ownerDepartmentIds !== undefined) {
    filter.ownerDepartmentId = {
      $in: filters.ownerDepartmentIds,
    };
  }

  return filter;
}
