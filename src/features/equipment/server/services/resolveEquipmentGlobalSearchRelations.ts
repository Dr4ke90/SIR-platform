import { findEmployeeIdsByName } from "@/features/employees/server/repositories/employeeRepo";
import { findProjectIdsByName } from "@/features/projects/server/repositories/projectRepo";
import { findDepartmentIdsByName } from "@/features/departments/server/repositories/departmentRepo";
import { findLocationIdsByName } from "@/features/locations/server/repositories/locationRepo";
import { findStockroomIdsByName } from "@/features/stockrooms/server/repositories/stockroomRepo";
import { can, type Access } from "@/features/permissions/policy";
import { EQUIPMENT_GLOBAL_SEARCH_CONFIG } from "@/features/equipment/constants/equipmentSearch.constants";

import type { ResolvedEquipmentRelationFilters } from "@/features/equipment/types/equipmentRelationFilters.type";

// Identificăm entitățile asociate care corespund expresiei
// introduse în câmpul de căutare globală.
export async function resolveEquipmentGlobalSearchRelations(
  user: Access,
  search?: string,
): Promise<ResolvedEquipmentRelationFilters> {
  const normalizedSearch = search?.trim();

  // Evităm complet interogările pentru căutări goale
  // sau mai scurte decât limita configurată.
  if (
    !normalizedSearch ||
    normalizedSearch.length < EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH
  ) {
    return {};
  }

  // Verificăm permisiunile înainte de interogarea entităților
  // asociate pentru a evita accesarea informațiilor restricționate.
  const canViewEmployees = can(user, "employees", "view");
  const canViewProjects = can(user, "projects", "view");

  // Executăm în paralel exclusiv căutările autorizate.
  // Departamentele sunt interogate o singură dată.
  const [custodianIds, projectIds, stockroomIds, departmentIds, locationIds] =
    await Promise.all([
      // Căutăm responsabili doar dacă utilizatorul poate vedea angajații.
      canViewEmployees ? findEmployeeIdsByName(normalizedSearch) : [],

      // Căutăm proiecte doar dacă utilizatorul le poate vizualiza.
      canViewProjects ? findProjectIdsByName(normalizedSearch) : [],

      // Entitățile organizaționale disponibile în inventar.
      findStockroomIdsByName(normalizedSearch),
      findDepartmentIdsByName(normalizedSearch),
      findLocationIdsByName(normalizedSearch),
    ]);

  // Excludem responsabilul fictiv utilizat pentru
  // echipamentele istorice aflate în rezervă.
  const validCustodianIds = custodianIds.filter((id) => id !== "E0000");

  // Păstrăm exclusiv relațiile pentru care există rezultate.
  const resolved: ResolvedEquipmentRelationFilters = {};

  // Responsabili identificați după nume.
  if (validCustodianIds.length > 0) {
    resolved.custodianIds = validCustodianIds;
  }

  // Proiecte identificate după denumire.
  if (projectIds.length > 0) {
    resolved.projectIds = projectIds;
  }

  // Gestiuni identificate după denumire.
  if (stockroomIds.length > 0) {
    resolved.stockroomIds = stockroomIds;
  }

  // Reutilizăm aceleași rezultate pentru departamentul
  // proprietar și departamentul operațional.
  if (departmentIds.length > 0) {
    resolved.ownerDepartmentIds = departmentIds;
    resolved.departmentIds = departmentIds;
  }

  // Locații identificate după denumire.
  if (locationIds.length > 0) {
    resolved.locationIds = locationIds;
  }

  return resolved;
}
