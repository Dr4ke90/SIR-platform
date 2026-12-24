import axios from "axios";

import type { MovementType } from "@/features/movements/types/movement.type";

// Obținem numărul estimativ al procesului-verbal.
export async function getMovementIdPreview(
  type: MovementType,
  signal?: AbortSignal,
): Promise<string> {
  try {
    // Solicităm previzualizarea pentru tipul de mișcare selectat.
    const { data } = await axios.get<{ id: string }>(
      "/api/movements/preview-id",
      {
        params: { type },
        signal,
      },
    );

    return data.id;
  } catch (error) {
    // Permitem anularea cererilor devenite inutile.
    if (axios.isCancel(error)) {
      throw error;
    }

    // Preluăm mesajul de eroare transmis de server.
    if (axios.isAxiosError<{ error?: string }>(error)) {
      const message = error.response?.data?.error;

      if (typeof message === "string" && message.trim()) {
        throw new Error(message);
      }
    }

    // Mesaj implicit pentru erorile de comunicare.
    throw new Error("Numărul procesului-verbal nu a putut fi obținut.");
  }
}
