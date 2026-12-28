import type { MRT_ColumnFiltersState } from "material-react-table";

import type {
  EquipmentFilters,
  EquipmentStatusFilter,
} from "@/features/equipment/types/equipmentQuery.type";

import { statuses } from "@/features/equipment/types/equipmentAssignment.type";

// Statusurile acceptate pentru filtrarea inventarului.
const AVAILABLE_STATUSES: readonly EquipmentStatusFilter[] = [
  ...statuses,
  "Neclasificat",
];

// Transformăm filtrele tabelului în parametri acceptați de API.
export function buildEquipmentColumnFilters(
  columnFilters: MRT_ColumnFiltersState,
): EquipmentFilters {
  const filters: EquipmentFilters = {};

  for (const { id, value } of columnFilters) {
    // Ignorăm valorile incompatibile sau goale.
    if (typeof value !== "string") {
      continue;
    }

    const normalizedValue = value.trim();

    if (!normalizedValue) {
      continue;
    }

    switch (id) {
      // Proprietățile textuale ale echipamentului.
      case "id":
      case "type":
      case "model":
      case "series":
        filters[id] = normalizedValue;
        break;

      // Proprietățile relaționale.
      case "custodianName":
      case "projectName":
      case "stockroomName":
      case "ownerDepartmentName":
      case "departmentName":
      case "locationName":
        filters[id] = normalizedValue;
        break;

      // Acceptăm exclusiv statusurile cunoscute.
      case "stockStatus": {
        const status = AVAILABLE_STATUSES.find(
          (item) => item === normalizedValue,
        );

        if (status) {
          filters.stockStatus = status;
        }

        break;
      }

      // Validăm modul de alocare selectat.
      case "assignmentMode":
        if (
          normalizedValue === "mobile" ||
          normalizedValue === "fixed" ||
          normalizedValue === "unspecified" ||
          normalizedValue === "none"
        ) {
          filters.assignmentMode = normalizedValue;
        }

        break;
    }
  }

  return filters;
}
