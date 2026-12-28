import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";
import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";
import { buildEquipmentGroupExpression } from "@/features/equipment/server/expressions/buildEquipmentGroupExpression";
import { escapeRegex } from "@/shared/utils/escapeRegex";

// Construim filtrele pentru proprietățile existente direct
// în documentul echipamentului din MongoDB.
export function buildEquipmentDirectFilter(
  filters: EquipmentFilters = {},
): QueryFilter<StoredEquipment> {
  const filter: QueryFilter<StoredEquipment> = {};

  // Numărul de inventar permite căutarea parțială.
  if (filters.id) {
    filter.id = {
      $regex: escapeRegex(filters.id),
      $options: "i",
    };
  }

  // Tipul echipamentului este selectat din catalog.
  if (filters.type) {
    filter.type = filters.type;
  }

  // Categoria este utilizată inclusiv de filtrele rapide.
  if (filters.category) {
    filter.category = filters.category;
  }

  if (filters.group) {
    filter.$expr = {
      $eq: [buildEquipmentGroupExpression(), filters.group],
    };
  }

  // Modelul permite căutarea parțială.
  if (filters.model) {
    filter.model = {
      $regex: escapeRegex(filters.model),
      $options: "i",
    };
  }

  // Seria permite căutarea parțială.
  if (filters.series) {
    filter.series = {
      $regex: escapeRegex(filters.series),
      $options: "i",
    };
  }

  return filter;
}
