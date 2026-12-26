import axios from "axios";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

export const postEquipment = async (
  payloads: Partial<EquipmentType>[],
): Promise<EquipmentType[]> => {
  const promises = payloads.map((payload) =>
    axios.post(EQUIPMENT_API.BASE, payload),
  );

  const responses = await Promise.all(promises);

  return responses.map((response) => response.data.data);
};
