"use client";

import { useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchMovementStatistics } from "@/features/movements/client/api/fetchMovementStatistics";

import { movementQueryKeys } from "@/features/movements/client/queries/movementQueryKeys";

// Gestionăm încărcarea și memorarea statisticilor
// proceselor-verbale afișate în navbar.
export function useMovementStatistics() {
  const { user } = useUser();
  const allowed = usePermissions();

  // Verificăm accesul la cel puțin un tip de document.
  const enabled = Boolean(user) && (allowed("handovers") || allowed("returns"));

  return useQuery({
    queryKey: movementQueryKeys.statistics(user),

    queryFn: ({ signal }) => fetchMovementStatistics(signal),

    enabled,

    // Statisticile rămân proaspete timp de un minut.
    staleTime: 60_000,

    // Eliminăm rezultatele inactive după cinci minute.
    gcTime: 300_000,

    refetchOnWindowFocus: false,

    retry: 1,
  });
}
