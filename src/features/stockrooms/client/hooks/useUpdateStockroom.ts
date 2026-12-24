import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { updateStockroom } from "../api/updateStockroom";

export function useUpdateStockroom() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateStockroom,
    onSuccess: async () => {
      await Promise.all(
        ["stockrooms", "equipmentIt", "employees", "stockroomHistory"].map(
          (key) => cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onError: (error) => {
      toast.error(
        (isAxiosError(error) && error.response?.data?.error) ||
          "Salvarea a eșuat.",
      );
    },
  });
}
