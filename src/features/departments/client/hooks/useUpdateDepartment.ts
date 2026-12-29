import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { updateDepartment } from "../api/updateDepartment";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

export function useUpdateDepartment() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateDepartment,
    onSuccess: async () => {
      await Promise.all([
        // Actualizăm lista departamentelor.
        cache.invalidateQueries({
          queryKey: ["departments"],
        }),

        // Actualizăm denumirile departamentelor din inventar
        // și din fișele individuale ale echipamentelor.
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
