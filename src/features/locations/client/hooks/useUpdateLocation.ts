import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { updateLocation } from "../api/updateLocation";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";

export function useUpdateLocation() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateLocation,
    onSuccess: async () => {
      await Promise.all([
        // Actualizăm lista locațiilor.
        cache.invalidateQueries({
          queryKey: ["locations"],
        }),

        // Actualizăm denumirile locațiilor din inventar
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
