import axios from "axios";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

// Încărcăm informațiile complete ale unui singur echipament.
// Permitem anularea cererii prin TanStack Query.
export async function fetchEquipmentById(
  id: string,
  signal?: AbortSignal,
): Promise<EnrichedEquipmentType> {
  const { data } = await axios.get<{
    data: EnrichedEquipmentType;
  }>(EQUIPMENT_API.BY_ID(id), {
    signal,
  });

  return data.data;
}
