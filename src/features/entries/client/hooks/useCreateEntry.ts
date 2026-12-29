import { postEntry } from "@/features/entries/client/api/postEntry";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

export const useCreateEntry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: FormData) => postEntry(data),

    onSuccess: async () => {
      await Promise.all([
        // Actualizăm lista achizițiilor.
        queryClient.invalidateQueries({
          queryKey: ["entries"],
        }),

        // Echipamentele nou-create modifică inventarul și statisticile.
        invalidateEquipmentQueries(queryClient, {
          statistics: true,
          details: false,
          changeLogs: false,
        }),
      ]);
    },

    onError: (error) => {
      console.error("A apărut o eroare la salvare:", error);
    },
  });
};
