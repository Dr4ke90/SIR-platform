"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { usePermissions } from "@/features/permissions/client/usePermissions";

import { fetchEquipmentById } from "@/features/equipment/client/api/fetchequipmentById";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

// ============================================================
// DETALIILE INDIVIDUALE ALE ECHIPAMENTULUI
// ============================================================

export function useEquipmentById(id: string) {
  const { user } = useUser();
  const allowed = usePermissions();

  const equipmentId = id.trim();

  // Verificăm autentificarea, identificatorul și accesul la inventar.
  const enabled =
    Boolean(user) &&
    Boolean(equipmentId) &&
    (allowed("equipment") || allowed("phones") || allowed("tablets"));

  return useQuery<EnrichedEquipmentType>({
    // Separăm cache-ul după utilizator, permisiuni și echipament.
    queryKey: equipmentQueryKeys.detail(user, equipmentId),

    enabled,

    // Încărcăm exclusiv echipamentul solicitat.
    queryFn: ({ signal }) => fetchEquipmentById(equipmentId, signal),

    // Considerăm informațiile actuale timp de cinci minute.
    staleTime: 300_000,

    // Păstrăm datele inactive în cache timp de zece minute.
    gcTime: 600_000,

    // Evităm reîncărcarea automată la revenirea în aplicație.
    refetchOnWindowFocus: false,

    // Evităm repetarea cererilor pentru erorile permanente.
    retry: (failureCount, error) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        if (
          status === 400 ||
          status === 401 ||
          status === 403 ||
          status === 404
        ) {
          return false;
        }
      }

      // Permitem o singură reîncercare pentru erorile temporare.
      return failureCount < 1;
    },
  });
}
