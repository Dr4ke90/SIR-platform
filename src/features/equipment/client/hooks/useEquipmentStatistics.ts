"use client";

import { useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchEquipmentStatistics } from "@/features/equipment/client/api/fetchEquipmentStatistics";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

/**
 * Gestionează statisticile inventarului autorizat.
 * Cache-ul este independent de paginare, filtrare și sortare.
 */
export function useEquipmentStatistics() {
  const { user } = useUser();
  const allowed = usePermissions();

  // Verificăm accesul la inventar.
  const enabled =
    Boolean(user) &&
    (allowed("equipment") || allowed("phones") || allowed("tablets"));

  return useQuery({
    queryKey: equipmentQueryKeys.statistics(user),

    enabled,

    // Permitem anularea solicitărilor devenite inutile.
    queryFn: ({ signal }) => fetchEquipmentStatistics(signal),

    // Statisticile sunt considerate proaspete timp de cinci minute.
    staleTime: 300_000,

    // Păstrăm statisticile inactive în cache timp de zece minute.
    gcTime: 600_000,

    refetchOnWindowFocus: false,

    retry: 1,
  });
}
