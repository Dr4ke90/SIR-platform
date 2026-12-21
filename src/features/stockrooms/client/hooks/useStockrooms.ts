import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { fetchAllStockrooms } from "../api/fetchAllStockrooms";

export function useStockrooms() {
  const { user } = useUser();
  return useQuery({
    queryKey: ["stockrooms", user?.id, user?.role],
    enabled: !!user,
    queryFn: fetchAllStockrooms,
  });
}
