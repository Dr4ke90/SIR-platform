import { useMemo } from "react";

import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useDepartments } from "@/features/departments/client/hooks/useDepartments";
import { useLocations } from "@/features/locations/client/hooks/useLocations";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import type { EquipmentLogReferences } from "@/features/equipment/client/utils/formatEquipmentChangeLogValue";

// Structura minimă necesară pentru identificarea unei entități.
interface ReferenceItem {
  id: string;
  name: string;
}

// Transformăm lista entităților într-un dicționar ID → denumire.
function createReferenceMap(
  items: readonly ReferenceItem[] = [],
): ReadonlyMap<string, string> {
  return new Map(items.map((item) => [item.id, item.name]));
}

// Pregătim referințele necesare afișării istoricului echipamentelor.
export function useEquipmentLogReferences(): EquipmentLogReferences {
  const allowed = usePermissions();

  // Reutilizăm hook-urile și cache-ul modulelor existente.
  const { data: employees } = useEmployees();
  const { data: projects } = useProjects();
  const { data: departments } = useDepartments();
  const { data: locations } = useLocations();
  const { data: stockrooms } = useStockrooms();

  // Verificăm accesul inclusiv pentru datele existente în cache.
  const canViewEmployees = allowed("employees");
  const canViewProjects = allowed("projects");

  // Reconstruim dicționarele doar când datele se modifică.
  return useMemo(
    () => ({
      employees: createReferenceMap(canViewEmployees ? employees : undefined),

      projects: createReferenceMap(canViewProjects ? projects : undefined),

      departments: createReferenceMap(departments),

      locations: createReferenceMap(locations),

      stockrooms: createReferenceMap(stockrooms),
    }),
    [
      employees,
      projects,
      departments,
      locations,
      stockrooms,
      canViewEmployees,
      canViewProjects,
    ],
  );
}
