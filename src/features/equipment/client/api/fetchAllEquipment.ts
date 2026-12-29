import axios from "axios";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

// Încărcăm lista completă pentru componentele existente.
// Permitem anularea cererilor devenite inutile.
export const fetchAllEquipment = async (
  signal?: AbortSignal,
): Promise<EnrichedEquipmentType[]> => {
  const { data } = await axios.get<{
    data: EnrichedEquipmentType[];
  }>(EQUIPMENT_API.BASE, { signal });

  return data.data;
};
