import axios from "axios";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

import type {
  AssignStockroomPayload,
  AssignStockroomResponse,
} from "@/features/equipment/types/assignStockroom.type";

// Preluăm unul sau mai multe echipamente în gestiune.
export async function assignStockroom(
  payload: AssignStockroomPayload,
): Promise<AssignStockroomResponse> {
  try {
    // Transmitem întregul lot către endpoint-ul dedicat.
    const { data } = await axios.post<AssignStockroomResponse>(
      EQUIPMENT_API.ASSIGN_STOCKROOMS,
      payload,
    );

    return data;
  } catch (error) {
    // Preluăm mesajul de eroare transmis de server.
    if (axios.isAxiosError<{ error?: string }>(error)) {
      const message = error.response?.data?.error;

      if (typeof message === "string" && message.trim()) {
        throw new Error(message);
      }

      // Tratăm separat lipsa răspunsului de la server.
      if (!error.response) {
        throw new Error(
          "Serverul nu a răspuns. Verifică inventarul înainte de a reîncerca.",
        );
      }
    }

    // Mesaj implicit pentru erorile neprevăzute.
    throw new Error(
      "Preluarea în gestiune a eșuat. Verifică datele și încearcă din nou.",
    );
  }
}
