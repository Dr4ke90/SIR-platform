"use client";

import { hashKey, useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchEquipmentList } from "@/features/equipment/client/api/fetchEquipmentList";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

import type { EquipmentQuery } from "@/features/equipment/types/equipmentQuery.type";

/**
 * Gestionează încărcarea paginată a inventarului.
 * Fiecare combinație de parametri beneficiază de cache propriu.
 */
export function useEquipmentList(query: EquipmentQuery) {
  const { user } = useUser();
  const allowed = usePermissions();

  // Verificăm accesul la cel puțin o categorie de inventar.
  const enabled =
    Boolean(user) &&
    (allowed("equipment") || allowed("phones") || allowed("tablets"));

  // Construim cheia specifică utilizatorului și paginii.
  const queryKey = equipmentQueryKeys.list(user, query);

  return useQuery({
    queryKey,

    enabled,

    // Transmitem semnalul de anulare către Axios.
    queryFn: ({ signal }) => fetchEquipmentList(query, signal),

    // Păstrăm datele precedente exclusiv la schimbarea paginii.
    // Verificăm inclusiv utilizatorul, permisiunile și filtrele.
    placeholderData: (previousData, previousQuery) => {
      if (!enabled || !previousData || !previousQuery) {
        return undefined;
      }

      const previousKey = previousQuery.queryKey;

      const expectedKey = equipmentQueryKeys.list(user, {
        ...query,
        page: previousData.page,
      });

      if (hashKey(previousKey) !== hashKey(expectedKey)) {
        return undefined;
      }

      return previousData;
    },

    // Păstrăm rezultatele proaspete timp de un minut.
    staleTime: 60_000,

    // Eliminăm paginile inactive din cache după cinci minute.
    gcTime: 300_000,

    // Evităm reîncărcarea automată la revenirea în fereastră.
    refetchOnWindowFocus: false,

    // Permitem o singură reîncercare.
    retry: 1,
  });
}
