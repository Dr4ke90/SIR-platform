import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import {
  EQUIPMENT_GLOBAL_SEARCH_CONFIG,
  EQUIPMENT_GLOBAL_SEARCH_FIELDS,
} from "@/features/equipment/constants/equipmentSearch.constants";

import { escapeRegex } from "@/shared/utils/escapeRegex";

// Construim filtrul pentru căutarea globală în proprietățile
// directe ale echipamentului.
export function buildEquipmentGlobalSearchFilter(
  search?: string,
): QueryFilter<StoredEquipment> {
  const normalizedSearch = search?.trim();

  // Evităm căutările goale sau prea scurte.
  if (
    !normalizedSearch ||
    normalizedSearch.length < EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH
  ) {
    return {};
  }

  // Neutralizăm caracterele speciale o singură dată,
  // înainte de construirea condițiilor MongoDB.
  const escapedSearch = escapeRegex(normalizedSearch);

  // Construim câte o condiție pentru fiecare proprietate
  // inclusă în configurația căutării globale.
  const conditions: QueryFilter<StoredEquipment>[] =
    EQUIPMENT_GLOBAL_SEARCH_FIELDS.map((field) => ({
      [field]: {
        $regex: escapedSearch,
        $options: "i",
      },
    }));

  // Echipamentul este acceptat dacă expresia căutată
  // se regăsește în cel puțin una dintre proprietăți.
  return {
    $or: conditions,
  };
}
