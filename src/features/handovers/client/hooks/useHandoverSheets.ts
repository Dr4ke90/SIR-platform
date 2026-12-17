import { usePermissions } from "@/features/permissions/client/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { fetchAllHandoverSheets } from "@/features/handovers/client/api/fetchAllHandoverSheets";

export const useHandoverSheets = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<HandoverSheet[]>({
    queryKey: ["handovers"],
    enabled: allowed("handovers"),
    queryFn: fetchAllHandoverSheets,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};
