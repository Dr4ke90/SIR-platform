import { findEmployeeIdsByName } from "@/features/employees/server/repositories/employeeRepo";
import { findProjectIdsByName } from "@/features/projects/server/repositories/projectRepo";
import { findDepartmentIdsByName } from "@/features/departments/server/repositories/departmentRepo";
import { findLocationIdsByName } from "@/features/locations/server/repositories/locationRepo";
import { findStockroomIdsByName } from "@/features/stockrooms/server/repositories/stockroomRepo";

import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

import type {
  EquipmentRelationFilterResult,
  ResolvedEquipmentRelationFilters,
} from "@/features/equipment/types/equipmentRelationFilters.type";

// Identificăm entitățile asociate echipamentelor pe baza
// filtrelor de denumire validate anterior.
export async function resolveEquipmentRelationFilters(
  filters: EquipmentFilters = {},
): Promise<EquipmentRelationFilterResult> {
  // Memorăm temporar căutările departamentelor în cadrul
  // aceleiași cereri pentru a evita interogările duplicate.
  const departmentLookups = new Map<string, Promise<string[]>>();

  // Reutilizăm rezultatul aceleiași căutări pentru departamentul
  // proprietar și departamentul operațional.
  function resolveDepartment(name: string): Promise<string[]> {
    const key = name.trim();

    const existing = departmentLookups.get(key);

    if (existing) {
      return existing;
    }

    const lookup = findDepartmentIdsByName(key);

    departmentLookups.set(key, lookup);

    return lookup;
  }

  // Executăm în paralel exclusiv căutările corespunzătoare
  // filtrelor active. Operațiunea nu utilizează o tranzacție.
  const [
    custodianIds,
    projectIds,
    stockroomIds,
    ownerDepartmentIds,
    departmentIds,
    locationIds,
  ] = await Promise.all([
    filters.custodianName
      ? findEmployeeIdsByName(filters.custodianName)
      : undefined,

    filters.projectName ? findProjectIdsByName(filters.projectName) : undefined,

    filters.stockroomName
      ? findStockroomIdsByName(filters.stockroomName)
      : undefined,

    filters.ownerDepartmentName
      ? resolveDepartment(filters.ownerDepartmentName)
      : undefined,

    filters.departmentName
      ? resolveDepartment(filters.departmentName)
      : undefined,

    filters.locationName
      ? findLocationIdsByName(filters.locationName)
      : undefined,
  ]);

  // Excludem responsabilul fictiv utilizat pentru
  // echipamentele istorice aflate în rezervă.
  const validCustodianIds = custodianIds?.filter((id) => id !== "E0000");

  // Construim rezultatul exclusiv cu filtrele active.
  const resolved: ResolvedEquipmentRelationFilters = {};

  if (validCustodianIds !== undefined) {
    resolved.custodianIds = validCustodianIds;
  }

  if (projectIds !== undefined) {
    resolved.projectIds = projectIds;
  }

  if (stockroomIds !== undefined) {
    resolved.stockroomIds = stockroomIds;
  }

  if (ownerDepartmentIds !== undefined) {
    resolved.ownerDepartmentIds = ownerDepartmentIds;
  }

  if (departmentIds !== undefined) {
    resolved.departmentIds = departmentIds;
  }

  if (locationIds !== undefined) {
    resolved.locationIds = locationIds;
  }

  // Filtrele individuale sunt combinate prin AND.
  // Dacă un singur filtru activ nu are rezultate,
  // întreaga selecție va fi goală.
  const hasEmptyFilter = Object.values(resolved).some(
    (ids) => ids.length === 0,
  );

  if (hasEmptyFilter) {
    return {
      hasMatches: false,
    };
  }

  // Returnăm identificatorii necesari construirii
  // interogării MongoDB pentru echipamente.
  return {
    hasMatches: true,
    filters: resolved,
  };
}
