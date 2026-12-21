import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { fetchAllLocations } from "../api/fetchAllLocations";

export function useLocations() {
  const { user } = useUser();
  return useQuery({
    queryKey: ["locations", user?.id, user?.role],
    enabled: !!user,
    queryFn: fetchAllLocations,
  });
}
