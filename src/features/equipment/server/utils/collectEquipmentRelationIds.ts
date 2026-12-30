import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";

import type { StockroomPlacement } from "@/features/stockrooms/types/stockroom.type";

// Adăugăm exclusiv identificatori valizi și normalizați.
function addId(target: Set<string>, value: unknown): void {
  if (typeof value !== "string") {
    return;
  }

  const id = value.trim();

  if (id) {
    target.add(id);
  }
}

// ============================================================
// RELAȚII DIRECTE
// ============================================================

/**
 * Colectează identificatorii unici ai angajaților,
 * proiectelor și gestiunilor din pagina curentă.
 */
export function collectEquipmentRelationIds(
  equipment: readonly EquipmentListRecord[],
) {
  const employeeIds = new Set<string>();
  const projectIds = new Set<string>();
  const stockroomIds = new Set<string>();

  for (const item of equipment) {
    // Ignorăm responsabilul fictiv și proiectul asociat
    // rezervelor din documentele istorice.
    if (item.custodianId?.trim() !== "E0000") {
      addId(employeeIds, item.custodianId);
      addId(projectIds, item.projectId);
    }

    // Încărcăm exclusiv gestiunea curentă.
    addId(stockroomIds, item.stockroomId);
  }

  return {
    employeeIds: Array.from(employeeIds),
    projectIds: Array.from(projectIds),
    stockroomIds: Array.from(stockroomIds),
  };
}

// ============================================================
// RELAȚII DE AMPLASARE
// ============================================================
// Colectăm identificatorii departamentelor și, opțional,
// ai locațiilor asociate gestiunilor.
export function collectEquipmentPlacementIds(
  equipment: readonly EquipmentListRecord[],
  stockrooms: ReadonlyMap<string, StockroomPlacement>,
  includeLocations = true,
) {
  const departmentIds = new Set<string>();
  const locationIds = new Set<string>();

  for (const item of equipment) {
    // Identificăm gestiunea administrativă.
    const stockroom = stockrooms.get(item.stockroomId?.trim() ?? "");

    // Departamentul proprietar al echipamentului.
    addId(departmentIds, item.ownerDepartmentId);

    // Prioritizăm departamentul gestiunii.
    addId(departmentIds, stockroom?.departmentId ?? item.departmentId);

    // Locația aparține exclusiv gestiunii.
    // Evităm colectarea ei pentru inventarul paginat.
    if (includeLocations) {
      addId(locationIds, stockroom?.locationId);
    }
  }

  return {
    departmentIds: Array.from(departmentIds),
    locationIds: Array.from(locationIds),
  };
}
