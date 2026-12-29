import { useMutation, useQueryClient } from "@tanstack/react-query";

import { assignStockroom } from "@/features/equipment/client/api/assignStockroom";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";
import type {
  AssignStockroomPayload,
  AssignStockroomResponse,
} from "@/features/equipment/types/assignStockroom.type";

// Gestionăm preluarea individuală sau multiplă în gestiune.
export function useAssignStockroom() {
  const queryClient = useQueryClient();

  return useMutation<AssignStockroomResponse, Error, AssignStockroomPayload>({
    mutationFn: assignStockroom,

    // Prevenim repetarea automată a operațiunii.
    retry: false,

    onSuccess: async (_data, variables) => {
      await Promise.all([
        // Actualizăm inventarul, statisticile, selecțiile,
        // fișele individuale și logurile echipamentelor afectate.
        invalidateEquipmentQueries(queryClient, {
          equipmentIds: variables.equipmentIds,
          statistics: true,
        }),

        // Actualizăm informațiile despre gestiuni.
        queryClient.invalidateQueries({
          queryKey: ["stockrooms"],
        }),
      ]);
    },
  });
}
