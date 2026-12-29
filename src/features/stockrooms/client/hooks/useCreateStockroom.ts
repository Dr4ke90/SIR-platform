import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { postStockroom } from "../api/postStockroom";

export function useCreateStockroom() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: postStockroom,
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
