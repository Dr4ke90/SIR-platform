import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { updateStockroom } from "../api/updateStockroom";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

export function useUpdateStockroom() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateStockroom,
    onSuccess: async () => {
      await Promise.all([
        // Actualizăm lista gestiunilor.
        cache.invalidateQueries({
          queryKey: ["stockrooms"],
        }),

        // Actualizăm informațiile despre gestionari.
        cache.invalidateQueries({
          queryKey: ["employees"],
        }),

        // Actualizăm istoricul gestiunilor.
        cache.invalidateQueries({
          queryKey: ["stockroomHistory"],
        }),

        // Actualizăm inventarul și fișele individuale deoarece
        // gestiunea determină amplasarea efectivă a echipamentelor.
        invalidateEquipmentQueries(cache, {
          allDetails: true,
          statistics: false,
          changeLogs: false,
        }),
      ]);
    },
    onError: (error) => {
      toast.error(
        (isAxiosError(error) && error.response?.data?.error) ||
          "Salvarea a eșuat.",
      );
    },
  });
}
