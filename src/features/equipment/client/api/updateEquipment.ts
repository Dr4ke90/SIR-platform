import axios from "axios";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

export const updateEquipment = async (
  id: string,
  payload: Partial<EquipmentType>,
): Promise<EquipmentType> => {
  const { data } = await axios.put(EQUIPMENT_API.BY_ID(id), payload);
  return data.data;
};
