import { usePermissions } from "@/features/permissions/client/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { getAllRequirements } from "@/features/requirements/client/api/getAllRequirements";
import { Requirement } from "@/features/requirements/types/requiment.type";

export const useRequirementData = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<Requirement[]>({
    queryKey: ["requirements"],
    enabled: allowed("requirements"),
    queryFn: getAllRequirements,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};
