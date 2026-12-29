"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateEquipment } from "@/features/equipment/client/api/updateEquipment";

import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Parametrii necesari actualizării unui echipament.
interface UpdateEquipmentParams {
  id: string;
  payload: Partial<EquipmentType>;
}

// ============================================================
// ACTUALIZAREA ECHIPAMENTULUI
// ============================================================

export const useUpdateEquipment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    // Transmitem serverului exclusiv modificările solicitate.
    mutationFn: ({ id, payload }: UpdateEquipmentParams) =>
      updateEquipment(id, payload),

    // Actualizăm cache-ul după confirmarea salvării.
    onSuccess: async (_data, { id }) => {
      await invalidateEquipmentQueries(queryClient, {
        equipmentIds: [id],

        // Editarea proprietăților tehnice nu modifică
        // distribuția echipamentelor pe categorii și statusuri.
        statistics: false,
      });
    },
  });
};
