import axios from "axios";

import type {
  GetChangeLogsParams,
  ChangeLogResponse,
} from "@/features/logs/types/changeLog.type";

// Citește istoricul paginat al modificărilor unei entități.
export async function getChangeLogs({
  entityType,
  entityId,
  page,
  pageSize,
}: GetChangeLogsParams): Promise<ChangeLogResponse> {
  const { data } = await axios.get<{
    data: ChangeLogResponse;
  }>(
    `/api/logs/${entityType}/${encodeURIComponent(entityId)}`,
    {
      params: {
        page,
        pageSize,
      },
    },
  );

  return data.data;
}