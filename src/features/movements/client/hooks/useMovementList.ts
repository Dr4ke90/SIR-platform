"use client";

import { hashKey, useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchMovementList } from "@/features/movements/client/api/fetchMovementList";

import { movementQueryKeys } from "@/features/movements/client/queries/movementQueryKeys";

import type { MovementClientQuery } from "@/features/movements/types/movementQuery.type";

// Gestionăm încărcarea paginată a proceselor-verbale.
export function useMovementList(query: MovementClientQuery) {
  const { user } = useUser();
  const allowed = usePermissions();

  // Verificăm accesul la cel puțin un tip de document.
  const enabled = Boolean(user) && (allowed("handovers") || allowed("returns"));

  const queryKey = movementQueryKeys.list(user, query);

  return useQuery({
    queryKey,

    enabled,

    // Transmitem semnalul de anulare către Axios.
    queryFn: ({ signal }) => fetchMovementList(query, signal),

    // Păstrăm rezultatele precedente numai la schimbarea
    // paginii, cu aceleași filtre și permisiuni.
    placeholderData: (previousData, previousQuery) => {
      if (!enabled || !previousData || !previousQuery) {
        return undefined;
      }

      const expectedKey = movementQueryKeys.list(user, {
        ...query,
        page: previousData.page,
      });

      if (hashKey(previousQuery.queryKey) !== hashKey(expectedKey)) {
        return undefined;
      }

      return previousData;
    },

    // Rezultatele rămân proaspete timp de un minut.
    staleTime: 60_000,

    // Eliminăm paginile inactive după cinci minute.
    gcTime: 300_000,

    // Evităm reîncărcările automate la revenirea în pagină.
    refetchOnWindowFocus: false,

    // Permitem o singură reîncercare la citire.
    retry: 1,
  });
}
