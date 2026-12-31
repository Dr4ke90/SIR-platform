"use client";

import { useQuery, skipToken } from "@tanstack/react-query";

import { getMovementIdPreview } from "@/features/movements/client/api/getMovementIdPreview";
import { movementQueryKeys } from "@/features/movements/client/queries/movementQueryKeys";
import type { MovementType } from "@/features/movements/types/movement.type";

// Obținem numărul estimativ pentru tipul de mișcare selectat.
export function useMovementIdPreview(type: MovementType | "") {
  return useQuery({
    queryKey: movementQueryKeys.preview(type),

    // Executăm cererea doar după selectarea tipului de mișcare.
    queryFn: type
      ? ({ signal }) => getMovementIdPreview(type, signal)
      : skipToken,

    // Numărul poate fi modificat prin operațiunile altor utilizatori.
    staleTime: 0,

    // Eliminăm rezultatul din cache când nu mai este utilizat.
    gcTime: 0,

    // Solicităm un număr actualizat la fiecare montare.
    refetchOnMount: "always",

    // Evităm schimbarea automată a numărului la revenirea în pagină.
    refetchOnWindowFocus: false,

    // Evităm repetarea automată a cererilor eșuate.
    retry: false,
  });
}
