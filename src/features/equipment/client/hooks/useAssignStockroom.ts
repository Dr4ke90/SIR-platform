import { useMutation, useQueryClient } from "@tanstack/react-query";

import { assignStockroom } from "@/features/equipment/client/api/assignStockroom";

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
      // Identificăm echipamentele afectate de operațiune.
      const equipmentIds = new Set(variables.equipmentIds);

      await Promise.all([
        // Actualizăm inventarul, statisticile și detaliile echipamentelor.
        queryClient.invalidateQueries({
          queryKey: ["equipmentIt"],
        }),

        // Actualizăm informațiile despre gestiuni.
        queryClient.invalidateQueries({
          queryKey: ["stockrooms"],
        }),

        // Invalidăm exclusiv logurile echipamentelor modificate.
        queryClient.invalidateQueries({
          queryKey: ["changeLogs", "equipment"],

          predicate: (query) => {
            const entityId = query.queryKey[2];

            return typeof entityId === "string" && equipmentIds.has(entityId);
          },
        }),
      ]);
    },
  });
}
