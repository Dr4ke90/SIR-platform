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

// ============================================================
// REZOLVAREA AMPLASĂRII
// ============================================================

// Încărcăm gestiunile înaintea departamentelor și locațiilor,
// deoarece acestea pot determina amplasarea efectivă.
async function resolveEquipmentPlacements(
  equipment: readonly EquipmentListRecord[],
  stockroomIds: readonly string[],
) {
  // Încărcăm exclusiv gestiunile paginii curente.
  const rooms = stockroomIds.length
    ? await findStockroomsByIds(stockroomIds)
    : [];

  // Construim dicționarul gestiunilor.
  const stockrooms = new Map(rooms.map((room) => [room.id, room]));

  // Determinăm departamentele și locațiile necesare.
  const { departmentIds, locationIds } = collectEquipmentPlacementIds(
    equipment,
    stockrooms,
  );

  // Încărcăm în paralel relațiile independente.
  const [departments, locations] = await Promise.all([
    departmentIds.length ? findDepartmentsByIds(departmentIds) : [],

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
): Promise<EquipmentListRelations> {
  // Evităm toate interogările pentru o pagină goală.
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

    resolveEquipmentPlacements(equipment, stockroomIds),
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
