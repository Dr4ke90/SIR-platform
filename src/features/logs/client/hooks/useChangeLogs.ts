import { useInfiniteQuery } from "@tanstack/react-query";

import { getChangeLogs } from "@/features/logs/client/api/getChangeLogs";

import type { ChangeLogEntity } from "@/features/logs/types/changeLog.type";

interface UseChangeLogsParams {
  entityType: ChangeLogEntity;
  entityId: string;
  pageSize?: number;
  enabled?: boolean;
}

// Construim cheia de cache pentru istoricul unei entități.
export const changeLogQueryKey = (
  entityType: ChangeLogEntity,
  entityId: string,
) => ["changeLogs", entityType, entityId] as const;

// Gestionăm încărcarea progresivă a istoricului modificărilor.
export function useChangeLogs({
  entityType,
  entityId,
  pageSize = 10,
  enabled = true,
}: UseChangeLogsParams) {
  const query = useInfiniteQuery({
    // Separăm cache-ul pentru fiecare entitate și dimensiune de pagină.
    queryKey: [...changeLogQueryKey(entityType, entityId), pageSize],

    // Începem încărcarea de la prima pagină.
    initialPageParam: 1,

    // Citim pagina solicitată din API.
    queryFn: ({ pageParam }) =>
      getChangeLogs({
        entityType,
        entityId,
        page: pageParam,
        pageSize,
      }),

    // Determinăm dacă mai există înregistrări de încărcat.
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage
        ? lastPage.pagination.page + 1
        : undefined,

    // Evităm cererile fără un identificator valid.
    enabled: enabled && Boolean(entityId.trim()),

    // Considerăm datele actuale timp de un minut.
    staleTime: 60_000,

    // Evităm reîncercările automate la refuzarea accesului.
    retry: false,
  });

  // Combinăm înregistrările tuturor paginilor încărcate.
  const logs = query.data?.pages.flatMap((page) => page.items) ?? [];

  // Extragem numărul total de modificări.
  const total = query.data?.pages[0]?.pagination.total ?? 0;

  return {
    logs,
    total,
    // Identificăm dacă istoricul a fost deja încărcat.
    hasData: query.data !== undefined,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
