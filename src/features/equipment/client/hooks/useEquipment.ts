"use client";

import { useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchAllEquipment } from "@/features/equipment/client/api/fetchAllEquipment";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

// ============================================================
// LISTA COMPLETĂ A ECHIPAMENTELOR
// ============================================================

// Păstrăm temporar acest hook pentru componentele care
// nu au fost migrate la interogări paginate sau individuale.
export const useEquipment = () => {
  const { user } = useUser();
  const allowed = usePermissions();

  // Verificăm autentificarea și accesul la inventar.
  const enabled =
    Boolean(user) &&
    (allowed("equipment") || allowed("phones") || allowed("tablets"));

  const { data, isLoading, isError, refetch } = useQuery<
    EnrichedEquipmentType[]
  >({
    // Separăm cache-ul în funcție de utilizator și permisiuni.
    queryKey: equipmentQueryKeys.legacyList(user),

    enabled,

    // Încărcăm lista completă cu suport pentru anularea cererii.
    queryFn: ({ signal }) => fetchAllEquipment(signal),

    // Păstrăm datele proaspete timp de cinci minute.
    staleTime: 300_000,

    // Eliminăm datele inactive după cinci minute.
    gcTime: 300_000,

    // Evităm reîncărcările automate la revenirea în aplicație.
    refetchOnWindowFocus: false,

    retry: 1,
  });

  return {
    data,
    isLoading,
    isError,
    refetch,
  };
};
