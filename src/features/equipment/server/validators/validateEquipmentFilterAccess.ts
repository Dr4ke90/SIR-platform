import { can, type Access } from "@/features/permissions/policy";

import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

// Verificăm dacă utilizatorul are dreptul să utilizeze
// filtrele asociate entităților protejate.
export function validateEquipmentFilterAccess(
  user: Access | null,
  filters: EquipmentFilters = {},
): void {
  // Identificăm filtrele care necesită acces la angajați.
  const hasEmployeeFilter =
    filters.custodianId !== undefined || filters.custodianName !== undefined;

  // Prevenim identificarea responsabililor prin filtre
  // atunci când utilizatorul nu poate vizualiza angajații.
  if (hasEmployeeFilter && !can(user, "employees", "view")) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a filtra după responsabil.",
      403,
      filters.custodianId !== undefined ? "custodianId" : "custodianName",
    );
  }

  // Identificăm filtrele care necesită acces la proiecte.
  const hasProjectFilter =
    filters.projectId !== undefined || filters.projectName !== undefined;

  // Prevenim identificarea proiectelor prin filtre
  // atunci când utilizatorul nu poate vizualiza proiectele.
  if (hasProjectFilter && !can(user, "projects", "view")) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a filtra după proiect.",
      403,
      filters.projectId !== undefined ? "projectId" : "projectName",
    );
  }
}
