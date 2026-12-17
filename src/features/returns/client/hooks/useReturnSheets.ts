import { usePermissions } from "@/features/permissions/client/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { fetchAllReturnSheets } from "@/features/returns/client/api/fetchAllReturnSheets";

export const useReturnSheets = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<HandoverSheet[]>({
    queryKey: ["returns"],
    enabled: allowed("returns"),
    queryFn: fetchAllReturnSheets,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};
