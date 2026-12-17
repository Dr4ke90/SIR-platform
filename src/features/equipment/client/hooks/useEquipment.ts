import { usePermissions } from "@/features/permissions/client/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { fetchAllEquipment } from "@/features/equipment/client/api/fetchAllEquipment";
import { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

export const useEquipment = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError, refetch } = useQuery<
    EnrichedEquipmentType[]
  >({
    queryKey: ["equipmentIt"],
    enabled: allowed("equipment") || allowed("phones") || allowed("tablets"),
    queryFn: fetchAllEquipment,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError, refetch };
};
