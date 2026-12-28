import axios from "axios";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

import { EQUIPMENT_GLOBAL_SEARCH_CONFIG } from "@/features/equipment/constants/equipmentSearch.constants";

import type {
  EquipmentQuery,
  EquipmentQueryResult,
} from "@/features/equipment/types/equipmentQuery.type";

/**
 * Solicită pagina curentă a inventarului folosind
 * filtrarea, sortarea și paginarea server-side.
 */
export async function fetchEquipmentList(
  query: EquipmentQuery,
  signal?: AbortSignal,
): Promise<EquipmentQueryResult> {
  const { page, pageSize, sortBy, sortDirection, search, filters } = query;

  // Construim parametrii de paginare.
  const params = new URLSearchParams();

  params.set("page", String(page));
  params.set("pageSize", String(pageSize));

  // Adăugăm criteriile de sortare active.
  if (sortBy) {
    params.set("sortBy", sortBy);
  }

  if (sortDirection) {
    params.set("sortDirection", sortDirection);
  }

  // Transmitem căutarea doar dacă respectă lungimea minimă.
  const normalizedSearch = search?.trim();

  if (
    normalizedSearch &&
    normalizedSearch.length >= EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH
  ) {
    params.set("search", normalizedSearch);
  }

  // Adăugăm exclusiv filtrele care conțin valori valide.
  if (filters) {
    for (const [field, value] of Object.entries(filters)) {
      if (typeof value !== "string") {
        continue;
      }

      const normalizedValue = value.trim();

      if (normalizedValue) {
        params.set(field, normalizedValue);
      }
    }
  }

  // Executăm cererea cu suport pentru anulare.
  const { data } = await axios.get<EquipmentQueryResult>(EQUIPMENT_API.LIST, {
    params,
    signal,
  });

  return data;
}
