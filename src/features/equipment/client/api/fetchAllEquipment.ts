import axios from "axios";
import { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

export const fetchAllEquipment = async (): Promise<EnrichedEquipmentType[]> => {
  const { data } = await axios.get(EQUIPMENT_API.BASE);
  return data.data;
};
