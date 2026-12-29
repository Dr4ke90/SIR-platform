"use client";

import { useQuery } from "@tanstack/react-query";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { resolveEquipmentSelection } from "@/features/equipment/client/api/resolveEquipmentSelection";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

import type { ResolveEquipmentSelectionRequest } from "@/features/equipment/types/equipmentSelection.type";

// Determinăm limita maximă dintre operațiunile disponibile.
const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// REZOLVAREA SELECȚIEI GLOBALE
// ============================================================

export function useResolveEquipmentSelection(
  payload: ResolveEquipmentSelectionRequest | null,
  isMenuOpen: boolean,
) {
  const { user } = useUser();

  // Verificăm dacă selecția poate fi procesată.
  const isWithinLimit =
    payload !== null &&
    Number.isSafeInteger(payload.expectedCount) &&
    payload.expectedCount > 0 &&
    payload.expectedCount <= MAX_RESOLVED_ITEMS &&
    payload.excludedIds.length <= EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS;

  // Activăm interogarea exclusiv la deschiderea meniului,
  // pentru administratorii cu o selecție procesabilă.
  const enabled = isMenuOpen && user?.role === "admin" && isWithinLimit;

  // Dezabonăm componenta de la interogarea activă
  // când meniul se închide sau selecția devine invalidă.
  const activePayload = enabled ? payload : null;

  const query = useQuery({
    queryKey: equipmentQueryKeys.selection(user, activePayload),

    enabled,

    // Transmitem semnalul de anulare către Axios.
    queryFn: ({ signal }) => {
      if (!activePayload) {
        throw new Error("Selecția globală nu este disponibilă.");
      }

      return resolveEquipmentSelection(activePayload, signal);
    },

    // Verificăm din nou eligibilitatea la fiecare deschidere.
    staleTime: 0,

    // Eliminăm rezultatele selecțiilor inactive.
    gcTime: 0,

    // Evităm reîncercările automate pentru conflicte
    // de selecție sau erori de validare.
    retry: false,

    // Rezolvarea este controlată de meniul acțiunilor.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Expunem rezultatul exclusiv după finalizarea
  // cu succes a verificării selecției curente.
  const resolvedSelection =
    enabled && query.isSuccess && !query.isFetching ? query.data : undefined;

  return {
    resolvedSelection,

    isResolving: enabled && query.isFetching,

    isResolveError: enabled && query.isError,

    resolveError: enabled ? query.error : null,

    isWithinLimit,

    maxResolvedItems: MAX_RESOLVED_ITEMS,
  };
}
