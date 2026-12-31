import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { AxiosError } from "axios";

import { createMovement } from "@/features/movements/client/api/createMovement";
import { movementQueryKeys } from "@/features/movements/client/queries/movementQueryKeys";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

import type {
  CreateMovementInput,
  CreateMovementResponse,
  CreateMovementErrorResponse,
} from "@/features/movements/types/createMovement.type";

// Gestionăm crearea proceselor-verbale de mișcare
// și actualizarea datelor afectate în interfață.
export function useCreateMovement() {
  const queryClient = useQueryClient();

  return useMutation<
    CreateMovementResponse,
    AxiosError<CreateMovementErrorResponse>,
    CreateMovementInput
  >({
    mutationFn: createMovement,

    // Prevenim repetarea automată a cererii de salvare
    // în cazul unei erori de rețea sau de server.
    retry: false,

    onSuccess: async (_data, variables) => {
      // Extragem identificatorii echipamentelor afectate.
      const equipmentIds = variables.items.map((item) => item.equipmentId);

      await Promise.all([
        // Actualizăm inventarul și echipamentele afectate.
        invalidateEquipmentQueries(queryClient, {
          equipmentIds,
          statistics: true,
        }),

        // Invalidăm listele proceselor-verbale.
        // Lista activă va fi actualizată automat.
        queryClient.invalidateQueries({
          queryKey: movementQueryKeys.lists(),
        }),

        // Actualizăm statisticile din navbar după
        // crearea unui proces-verbal.
        queryClient.invalidateQueries({
          queryKey: movementQueryKeys.statisticsRoot(),
        }),

        // Următoarea deschidere a formularului va solicita
        // un număr de document actualizat.
        queryClient.invalidateQueries({
          queryKey: movementQueryKeys.preview(variables.type),
          refetchType: "none",
        }),
      ]);
    },
  });
}
