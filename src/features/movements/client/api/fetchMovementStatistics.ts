import axios from "axios";

import type { MovementStatistics } from "@/features/movements/types/movementStatistics.type";

// Solicităm statisticile documentelor accesibile
// utilizatorului autentificat.
export async function fetchMovementStatistics(
  signal?: AbortSignal,
): Promise<MovementStatistics> {
  const { data } = await axios.get<MovementStatistics>(
    "/api/movements/statistics",
    {
      signal,
    },
  );

  return data;
}
