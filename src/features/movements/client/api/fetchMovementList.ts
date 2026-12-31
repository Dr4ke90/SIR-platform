import axios from "axios";

import type {
  MovementClientQuery,
  MovementListApiResponse,
  MovementQueryResult,
} from "@/features/movements/types/movementQuery.type";

// Solicităm lista paginată a proceselor-verbale,
// folosind filtrarea și sortarea pe server.
export async function fetchMovementList(
  query: MovementClientQuery,
  signal?: AbortSignal,
): Promise<MovementQueryResult> {
  const { page, pageSize, sortBy, sortDirection, filters } = query;

  // Construim parametrii de paginare.
  const params = new URLSearchParams();

  params.set("page", String(page));
  params.set("pageSize", String(pageSize));

  // Adăugăm criteriile de sortare active.
  if (sortBy) {
    params.set("sortBy", sortBy);
  }

  if (sortDirection) {
    params.set("sortDirection", sortDirection);
  }

  // Transmitem exclusiv filtrele completate.
  if (filters) {
    for (const [field, value] of Object.entries(filters)) {
      if (typeof value !== "string") continue;

      const normalizedValue = value.trim();

      if (normalizedValue) {
        params.set(field, normalizedValue);
      }
    }
  }

  // Permitem anularea cererilor devenite inutile
  // la schimbarea filtrelor sau a paginii.
  const { data } = await axios.get<MovementListApiResponse>("/api/movements", {
    params,
    signal,
  });

  // Convertim datele ISO în obiecte Date pentru
  // compatibilitate cu tabelul și tipurile existente.
  return {
    ...data,
    data: data.data.map((movement) => ({
      ...movement,
      date: new Date(movement.date),
      createdAt: new Date(movement.createdAt),
    })),
  };
}
