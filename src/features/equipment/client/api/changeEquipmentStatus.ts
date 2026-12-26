import axios from "axios";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

export async function changeEquipmentStatus(id: string, values: object) {
  try {
    await axios.post(EQUIPMENT_API.STATUS(id), values);
  } catch (error) {
    throw new Error(
      (axios.isAxiosError(error) && error.response?.data?.error) ||
        "Operație refuzată.",
    );
  }
}
