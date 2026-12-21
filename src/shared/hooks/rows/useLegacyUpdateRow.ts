import type { MRT_RowData } from "material-react-table";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { useUpdateRow, type UpdateFn } from "./useUpdateRow";

// Păstrăm istoricul în document până la migrarea fiecărui serviciu la change_logs.
const excluded = new Set([
  "projectName", "itemsLength", "createdBy", "id", "custodianName",
  "eqNo", "necesarCount", "teamMembers", "Date", "logs",
]);

export function useLegacyUpdateRow<T extends MRT_RowData & { id?: string }>(
  update: UpdateFn<T>,
) {
  const { user } = useUser();

  return useUpdateRow<T>(update, (original, values) => {
    if (!user) throw new Error("Sesiune indisponibilă.");

    const changes = Object.entries(values).filter(([key, value]) => {
      if (excluded.has(key) || value === undefined) return false;
      const previous = original[key];
      return Array.isArray(value) && Array.isArray(previous)
        ? JSON.stringify(value) !== JSON.stringify(previous)
        : !Object.is(value, previous);
    });
    if (!changes.length) return {};

    const entry = {
      name: user.name,
      modifiedAt: new Date(),
      modifiedFields: Object.fromEntries(
        changes.map(([key, value]) => [key, `${original[key]} => ${value}`]),
      ),
    };
    const payload = Object.fromEntries(changes);
    payload.logs = [...(original.logs ?? []), entry];
    return payload as Partial<T>;
  });
}
