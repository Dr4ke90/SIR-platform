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

  // Verificăm dacă avem rezultate care necesită
  // determinarea amplasării echipamentelor.
  const hasDepartments = Boolean(filters.departmentIds?.length);
  const hasLocations = Boolean(filters.locationIds?.length);

  // Evităm interogarea gestiunilor atunci când căutarea
  // nu identifică departamente operaționale sau locații.
  if (!hasDepartments && !hasLocations) {
    return conditions;
  }

  // Încărcăm o singură dată informațiile minimale ale gestiunilor.
  const stockrooms = await getStockroomPlacements();

  // Construim separat condiția pentru departamentul operațional.
  if (hasDepartments) {
    conditions.push(
      buildEquipmentPlacementFilter({
        departmentIds: filters.departmentIds,
        stockrooms,
      }),
    );
  }

  // Construim separat condiția pentru locația echipamentului.
  if (hasLocations) {
    conditions.push(
      buildEquipmentPlacementFilter({
        locationIds: filters.locationIds,
        stockrooms,
      }),
    );
  }

  // Returnăm condițiile pentru integrarea lor ulterioară
  // în operatorul $or al căutării globale.
  return conditions;
}
