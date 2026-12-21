import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { postLocation } from "../api/postLocation";

export function useCreateLocation() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: postLocation,
    onSuccess: async () => {
      await Promise.all(["locations","equipmentIt"].map(key =>
        cache.invalidateQueries({queryKey:[key]})));
    },
    onError: error => {
      toast.error((isAxiosError(error) && error.response?.data?.error) || "Salvarea a eșuat.");
    },
  });
}
