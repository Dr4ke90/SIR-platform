import { can, type Access } from "@/features/permissions/policy";

import { findEmployeesByIds } from "@/features/employees/server/repositories/employeeRepo";
import { findProjectsByIds } from "@/features/projects/server/repositories/projectRepo";
import { findStockroomsByIds } from "@/features/stockrooms/server/repositories/stockroomRepo";
import { findDepartmentsByIds } from "@/features/departments/server/repositories/departmentRepo";
import { findLocationsByIds } from "@/features/locations/server/repositories/locationRepo";

import {
  collectEquipmentRelationIds,
  collectEquipmentPlacementIds,
} from "@/features/equipment/server/utils/collectEquipmentRelationIds";

import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";
import type { EquipmentListRelations } from "@/features/equipment/types/equipmentListRelations.type";

// Configurăm relațiile opționale în funcție de
// informațiile necesare interfeței.
interface EquipmentRelationOptions {
  includeLocations?: boolean;
}

// ============================================================
// REZOLVAREA AMPLASĂRII
// ============================================================

async function resolveEquipmentPlacements(
  equipment: readonly EquipmentListRecord[],
  stockroomIds: readonly string[],
  includeLocations: boolean,
) {
  // Încărcăm exclusiv gestiunile paginii curente.
  const rooms = stockroomIds.length
    ? await findStockroomsByIds(stockroomIds)
    : [];

  // Construim dicționarul gestiunilor.
  const stockrooms = new Map(rooms.map((room) => [room.id, room]));

  const { departmentIds, locationIds } = collectEquipmentPlacementIds(
    equipment,
    stockrooms,
    includeLocations,
  );

  // Încărcăm în paralel relațiile independente.
  const [departments, locations] = await Promise.all([
    departmentIds.length ? findDepartmentsByIds(departmentIds) : [],

    // Lista este goală când locațiile nu sunt solicitate.
    locationIds.length ? findLocationsByIds(locationIds) : [],
  ]);

  return {
    stockrooms,

    departments: new Map(
      departments.map((department) => [department.id, department.name]),
    ),

    locations: new Map(
      locations.map((location) => [location.id, location.name]),
    ),
  };
}

// ============================================================
// REZOLVAREA RELAȚIILOR PAGINII CURENTE
// ============================================================

/**
 * Încarcă exclusiv entitățile necesare afișării
 * echipamentelor din pagina curentă.
 */
export async function resolveEquipmentListRelations(
  user: Access,
  equipment: readonly EquipmentListRecord[],
  options: EquipmentRelationOptions = {},
): Promise<EquipmentListRelations> {
  // Păstrăm comportamentul existent pentru apelurile
  // care necesită toate informațiile relaționale.
  const { includeLocations = true } = options;
  if (equipment.length === 0) {
    return {
      employees: new Map(),
      projects: new Map(),
      stockrooms: new Map(),
      departments: new Map(),
      locations: new Map(),
    };
  }

  // Colectăm identificatorii unici ai relațiilor directe.
  const { employeeIds, projectIds, stockroomIds } =
    collectEquipmentRelationIds(equipment);

  // Verificăm permisiunile înaintea interogării
  // entităților cu acces restricționat.
  const canViewEmployees = can(user, "employees", "view");
  const canViewProjects = can(user, "projects", "view");

  // Executăm în paralel operațiile independente.
  // Rezolvarea amplasării continuă imediat după
  // încărcarea gestiunilor.
  const [employees, projects, placements] = await Promise.all([
    canViewEmployees && employeeIds.length
      ? findEmployeesByIds(employeeIds)
      : [],

    canViewProjects && projectIds.length ? findProjectsByIds(projectIds) : [],

    resolveEquipmentPlacements(equipment, stockroomIds, includeLocations),
  ]);

  // Construim dicționarele utilizate la completarea
  // echipamentelor din pagina curentă.
  return {
    employees: new Map(
      employees.map((employee) => [employee.id, employee.name]),
    ),

    projects: new Map(projects.map((project) => [project.id, project.name])),

    ...placements,
  };
}
