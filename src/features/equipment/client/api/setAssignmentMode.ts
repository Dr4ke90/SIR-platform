import axios from "axios";
import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";
import type {
  SetAssignmentModePayload,
  SetAssignmentModeResponse,
} from "@/features/equipment/types/setAssignmentMode.type";

// Stabilim modul de alocare pentru echipamentele selectate.
export async function setAssignmentMode(
  payload: SetAssignmentModePayload,
): Promise<SetAssignmentModeResponse> {
  try {
    // Transmitem datele către endpoint-ul dedicat.
    const { data } = await axios.post<SetAssignmentModeResponse>(
      EQUIPMENT_API.ASSIGNMENT_MODE,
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
    }

    // Mesaj implicit pentru erorile de comunicare.
    throw new Error("Stabilirea modului de alocare a eșuat. Încearcă din nou.");
  }
}
