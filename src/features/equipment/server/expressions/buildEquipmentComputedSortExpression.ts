import {
  EQUIPMENT_ASSIGNMENT_SORT_ORDER,
  EQUIPMENT_STATUS_SORT_ORDER,
} from "@/features/equipment/constants/equipmentSort.constants";

import type { EquipmentComputedSortField } from "@/features/equipment/types/equipmentSort.type";

import { buildEquipmentAssignmentExpression } from "@/features/equipment/server/expressions/buildEquipmentAssignmentExpression";
import { buildEquipmentStatusExpression } from "@/features/equipment/server/expressions/buildEquipmentStatusExpression";

import { buildSortPriorityExpression } from "@/shared/server/expressions/buildSortPriorityExpression";

/**
 * Construiește expresia MongoDB utilizată pentru sortarea
 * proprietăților calculate ale echipamentelor.
 */
export function buildEquipmentComputedSortExpression(
  field: EquipmentComputedSortField,
) {
  switch (field) {
    // Calculăm statusul efectiv și prioritatea acestuia.
    case "stockStatus":
      return buildSortPriorityExpression(
        buildEquipmentStatusExpression(),
        EQUIPMENT_STATUS_SORT_ORDER,
      );

    // Calculăm modul efectiv de alocare și prioritatea acestuia.
    case "assignmentMode":
      return buildSortPriorityExpression(
        buildEquipmentAssignmentExpression(),
        EQUIPMENT_ASSIGNMENT_SORT_ORDER,
      );

    // Verificăm tratarea exhaustivă a câmpurilor calculate.
    default: {
      const unsupportedField: never = field;

      throw new Error(
        `Câmp de sortare calculată nesuportat: ${unsupportedField}`,
      );
    }
  }
}
