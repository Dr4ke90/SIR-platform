import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import type { PermissionCatalog } from "../policy";

// Ambele secțiuni folosesc același catalog de roluri.
export function usePermissionCatalog() {
  return useQuery({
    queryKey: ["permissions"],
    queryFn: async () =>
      (await axios.get<PermissionCatalog>("/api/permissions")).data,
    retry: false,
  });
}
