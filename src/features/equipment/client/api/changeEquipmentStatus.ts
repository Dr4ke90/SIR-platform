import axios from "axios";

export async function changeEquipmentStatus(id:string, values:object) {
  try {
    await axios.post("/api/it/equipment/"+encodeURIComponent(id)+"/status",values);
  } catch (error) {
    throw new Error((axios.isAxiosError(error) && error.response?.data?.error) || "Operație refuzată.");
  }
}
