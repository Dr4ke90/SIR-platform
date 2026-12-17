import { usePermissions } from "@/features/permissions/client/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { EntryType } from "@/features/entries/types/entry.type";
import { fetchAllEntries } from "@/features/entries/client/api/fetchAllEntries";

export const useAllEntries = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<EntryType[]>({
    queryKey: ["entries"],
    enabled: allowed("entries"),
    queryFn: fetchAllEntries,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};
