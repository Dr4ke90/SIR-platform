import axios from "axios";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

import type { EquipmentStatistics } from "@/features/equipment/types/equipmentStatistics.type";

/**
 * Solicită statisticile inventarului autorizat.
 * Rezultatele sunt independente de pagina curentă.
 */
export async function fetchEquipmentStatistics(
  signal?: AbortSignal,
): Promise<EquipmentStatistics> {
  const { data } = await axios.get<EquipmentStatistics>(
    EQUIPMENT_API.STATISTICS,
    {
      signal,
    },
  );

  return data;
}
