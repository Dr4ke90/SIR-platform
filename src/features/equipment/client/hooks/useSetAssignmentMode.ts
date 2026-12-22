import { useMutation, useQueryClient } from "@tanstack/react-query";

import { setAssignmentMode } from "@/features/equipment/client/api/setAssignmentMode";

import type {
  SetAssignmentModePayload,
  SetAssignmentModeResponse,
} from "@/features/equipment/types/setAssignmentMode.type";

// Gestionăm stabilirea modului de alocare pentru
// unul sau mai multe echipamente selectate.
export function useSetAssignmentMode() {
  const queryClient = useQueryClient();

  return useMutation<
    SetAssignmentModeResponse,
    Error,
    SetAssignmentModePayload
  >({
    mutationFn: setAssignmentMode,

    // Prevenim repetarea automată a operațiunii.
    retry: false,

    onSuccess: async (_data, variables) => {
      // Construim o colecție pentru identificarea rapidă
      // a echipamentelor afectate de operațiune.
      const equipmentIds = new Set(variables.equipmentIds);

      await Promise.all([
        // Actualizăm inventarul și paginile de detalii.
        queryClient.invalidateQueries({
          queryKey: ["equipmentIt"],
        }),

        // Invalidăm exclusiv logurile echipamentelor modificate.
        queryClient.invalidateQueries({
          queryKey: ["changeLogs", "equipment"],

          predicate: (query) => {
            const entityId = query.queryKey[2];

            return (
              typeof entityId === "string" &&
              equipmentIds.has(entityId)
            );
          },
        }),
      ]);
    },
  });
}