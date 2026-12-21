import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { postDepartment } from "../api/postDepartment";

export function useCreateDepartment() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: postDepartment,
    onSuccess: async () => {
      await Promise.all(["departments","equipmentIt"].map(key =>
        cache.invalidateQueries({queryKey:[key]})));
    },
    onError: error => {
      toast.error((isAxiosError(error) && error.response?.data?.error) || "Salvarea a eșuat.");
    },
  });
}
