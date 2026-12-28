import {
  EQUIPMENT_FILTER_FIELDS,
  EQUIPMENT_QUERY_LIMITS,
} from "@/features/equipment/constants/equipmentQuery.constants";
import {
  EQUIPMENT_GROUPS,
  type EquipmentGroupValue,
} from "@/features/equipment/constants/equipmentFilters";
import { statuses } from "@/features/equipment/types/equipmentAssignment.type";

import type {
  EquipmentFilters,
  EquipmentStatusFilter,
} from "@/features/equipment/types/equipmentQuery.type";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

// Câmpurile utilizate pentru identificarea entităților asociate.
const ID_FIELDS = new Set<keyof EquipmentFilters>([
  "id",
  "custodianId",
  "projectId",
  "stockroomId",
  "originRoomId",
  "ownerDepartmentId",
  "departmentId",
  "locationId",
]);

// Statusurile acceptate pentru filtrarea inventarului.
// Includem și statusul calculat pentru echipamentele istorice.
const ALLOWED_STATUSES: readonly EquipmentStatusFilter[] = [
  ...statuses,
  "Neclasificat",
];

// Valorile disponibile în filtrul modului de alocare.
const ALLOWED_ASSIGNMENT_MODES: readonly NonNullable<
  EquipmentFilters["assignmentMode"]
>[] = ["mobile", "fixed", "unspecified", "none"];

// Validăm și normalizăm valoarea unui filtru textual.
function validateTextFilter(
  value: string,
  field: keyof EquipmentFilters,
): string {
  const normalizedValue = value.trim();

  // Respingem filtrele goale sau formate exclusiv din spații.
  if (!normalizedValue) {
    throw new EquipmentQueryError(
      "Valoarea filtrului nu poate fi goală.",
      400,
      field,
    );
  }

  // Aplicăm limita corespunzătoare tipului de proprietate.
  const maxLength = ID_FIELDS.has(field)
    ? EQUIPMENT_QUERY_LIMITS.MAX_ID_LENGTH
    : EQUIPMENT_QUERY_LIMITS.MAX_FILTER_LENGTH;

  if (normalizedValue.length > maxLength) {
    throw new EquipmentQueryError(
      `Valoarea filtrului poate conține maximum ${maxLength} de caractere.`,
      400,
      field,
    );
  }

  return normalizedValue;
}

// Validăm statusul operațional al echipamentului.
function validateStatus(value: string): EquipmentStatusFilter {
  const status = ALLOWED_STATUSES.find((item) => item === value);

  if (!status) {
    throw new EquipmentQueryError(
      "Statusul echipamentului este invalid.",
      400,
      "stockStatus",
    );
  }

  return status;
}

// Validăm modul de alocare utilizat pentru filtrare.
function validateAssignmentMode(
  value: string,
): NonNullable<EquipmentFilters["assignmentMode"]> {
  const mode = ALLOWED_ASSIGNMENT_MODES.find((item) => item === value);

  if (!mode) {
    throw new EquipmentQueryError(
      "Modul de alocare este invalid.",
      400,
      "assignmentMode",
    );
  }

  return mode;
}

// Acceptăm exclusiv grupurile configurate în inventar.
function validateEquipmentGroup(value: string): EquipmentGroupValue {
  const group = EQUIPMENT_GROUPS.find((item) => item.value === value);

  if (!group) {
    throw new EquipmentQueryError(
      "Categoria rapidă solicitată este invalidă.",
      400,
      "group",
    );
  }

  return group.value;
}

// Construim obiectul de filtre folosind exclusiv
// proprietățile acceptate de configurația inventarului.
export function validateEquipmentFilters(
  params: URLSearchParams,
): EquipmentFilters {
  const filters: EquipmentFilters = {};

  for (const field of EQUIPMENT_FILTER_FIELDS) {
    const values = params.getAll(field);

    // Ignorăm filtrele care nu au fost specificate.
    if (values.length === 0) {
      continue;
    }

    // Respingem parametrii specificați de mai multe ori.
    if (values.length > 1) {
      throw new EquipmentQueryError(
        "Filtrul nu poate fi specificat de mai multe ori.",
        400,
        field,
      );
    }

    const value = validateTextFilter(values[0], field);

    // Aplicăm regulile specifice proprietăților cu valori limitate.
    switch (field) {
      case "group":
        filters.group = validateEquipmentGroup(value);
        break;
      case "stockStatus":
        filters.stockStatus = validateStatus(value);
        break;

      case "assignmentMode":
        filters.assignmentMode = validateAssignmentMode(value);
        break;

      default:
        filters[field] = value;
    }
  }

  return filters;
}
