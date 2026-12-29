import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postEquipment } from "@/features/equipment/client/api/postEquipment";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

export const useCreateEquipment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postEquipment,

    onSuccess: async () => {
      // Actualizăm inventarul și statisticile după crearea echipamentului.
      await invalidateEquipmentQueries(queryClient, {
        statistics: true,
        details: false,
        changeLogs: false,
      });
    },

    onError: (error) => {
      console.error("A apărut o eroare la salvare:", error);
    },
  });
};
