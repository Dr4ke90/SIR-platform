import type {
  EquipmentDirectSortField,
  MongoSortDirection,
} from "@/features/equipment/types/equipmentSort.type";

import type { SortDirection } from "@/shared/types/pagination.type";

import { EQUIPMENT_PAGINATION_CONFIG } from "@/features/equipment/constants/equipmentQuery.constants";

import { EQUIPMENT_SORT_STRATEGIES } from "@/features/equipment/constants/equipmentSort.constants";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

// Construim sortarea MongoDB pentru proprietățile
// existente direct în documentul echipamentului.
export function buildEquipmentDirectSort(
  sortBy: EquipmentDirectSortField = EQUIPMENT_PAGINATION_CONFIG.defaultSortField,
  sortDirection: SortDirection = EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection,
): Record<string, MongoSortDirection> {
  // Acceptăm exclusiv proprietățile configurate
  // pentru sortarea directă.
  if (
    !Object.hasOwn(EQUIPMENT_SORT_STRATEGIES, sortBy) ||
    EQUIPMENT_SORT_STRATEGIES[sortBy] !== "direct"
  ) {
    throw new EquipmentQueryError(
      "Câmpul nu permite sortarea directă.",
      400,
      "sortBy",
    );
  }

  // Verificăm direcția înainte de construirea sortării MongoDB.
  if (sortDirection !== "asc" && sortDirection !== "desc") {
    throw new EquipmentQueryError(
      "Direcția de sortare este invalidă.",
      400,
      "sortDirection",
    );
  }

  // Transformăm direcția utilizată în interfață
  // în valoarea numerică acceptată de MongoDB.
  const direction: MongoSortDirection = sortDirection === "asc" ? 1 : -1;

  // Utilizăm identificatorul intern MongoDB pentru
  // departajarea stabilă a valorilor identice.
  return {
    [sortBy]: direction,
    _id: direction,
  };
}
