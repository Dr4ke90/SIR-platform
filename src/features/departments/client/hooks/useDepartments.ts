import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { fetchAllDepartments } from "../api/fetchAllDepartments";

export function useDepartments() {
  const { user } = useUser();
  return useQuery({
    queryKey: ["departments", user?.id, user?.role],
    enabled: !!user,
    queryFn: fetchAllDepartments,
  });
}
