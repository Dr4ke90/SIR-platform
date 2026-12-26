import { EquipmentType } from "@/features/equipment/types/equipment.type";
import axios from "axios";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

export const fetchEquipmentById = async (
  id: string,
): Promise<EquipmentType> => {
  const { data } = await axios.get(EQUIPMENT_API.BY_ID(id));
  return data.data;
};
