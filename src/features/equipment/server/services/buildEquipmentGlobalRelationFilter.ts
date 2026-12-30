import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { ResolvedEquipmentRelationFilters } from "@/features/equipment/types/equipmentRelationFilters.type";

import { buildEquipmentPlacementFilter } from "@/features/equipment/server/filters/buildEquipmentPlacementFilter";

import { getStockroomPlacements } from "@/features/stockrooms/server/repositories/stockroomRepo";

// Construim condițiile relaționale pentru căutarea globală.
// Fiecare condiție poate identifica independent un echipament.
export async function buildEquipmentGlobalRelationFilter(
  filters: ResolvedEquipmentRelationFilters = {},
): Promise<QueryFilter<StoredEquipment>[]> {
  const conditions: QueryFilter<StoredEquipment>[] = [];

  // Responsabili identificați după nume.
  if (filters.custodianIds?.length) {
    conditions.push({
      custodianId: {
        $in: filters.custodianIds,
      },
    });
  }

  // Proiecte identificate după denumire.
  if (filters.projectIds?.length) {
    conditions.push({
      projectId: {
        $in: filters.projectIds,
      },
    });
  }

  // Gestiuni identificate după denumire.
  if (filters.stockroomIds?.length) {
    conditions.push({
      stockroomId: {
        $in: filters.stockroomIds,
      },
    });
  }

  // Departamente proprietare identificate după denumire.
  if (filters.ownerDepartmentIds?.length) {
    conditions.push({
      ownerDepartmentId: {
        $in: filters.ownerDepartmentIds,
      },
    });
  }

  // Determinăm departamentul operațional doar atunci când
  // căutarea identifică departamente corespunzătoare.
  if (filters.departmentIds?.length) {
    // Încărcăm informațiile minimale ale gestiunilor.
    const stockrooms = await getStockroomPlacements();

    // Identificăm echipamentele asociate departamentelor.
    conditions.push(
      buildEquipmentPlacementFilter({
        departmentIds: filters.departmentIds,
        stockrooms,
      }),
    );
  }

  // Returnăm condițiile relaționale pentru căutarea globală.
  return conditions;
}
