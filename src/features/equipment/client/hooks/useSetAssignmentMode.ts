import { useMutation, useQueryClient } from "@tanstack/react-query";

import { setAssignmentMode } from "@/features/equipment/client/api/setAssignmentMode";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";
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
      // Actualizăm inventarul, selecțiile, fișele individuale
      // și logurile echipamentelor afectate.
      await invalidateEquipmentQueries(queryClient, {
        equipmentIds: variables.equipmentIds,
        statistics: false,
      });
    },
  });
}
