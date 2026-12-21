import { useRef } from "react";
import type { MRT_RowData, MRT_TableOptions } from "material-react-table";
import { toast } from "react-toastify";

export type UpdateFn<T> = (params: {
  id: string;
  payload: Partial<T>;
}) => Promise<unknown>;

type BuildPayload<T> = (original: T, values: Record<string, unknown>) => Partial<T>;

export function useUpdateRow<T extends MRT_RowData & { id?: string }>(
  update: UpdateFn<T>,
  buildPayload: BuildPayload<T>,
): NonNullable<MRT_TableOptions<T>["onEditingRowSave"]> {
  const saving = useRef(false);

  return async ({ row, values, exitEditingMode, table }) => {
    // Evităm două salvări simultane la un dublu clic.
    if (saving.current) return;
    const { id } = row.original;
    if (!id) {
      toast.error("Lipsește identificatorul rândului.");
      return;
    }

    saving.current = true;
    try {
      const payload = buildPayload(row.original, values);
      if (Object.keys(payload).length) {
        await update({ id, payload });
      }
      // Utilizatorul poate să fi deschis între timp alt rând.
      if (table.getState().editingRow?.id === row.id) exitEditingMode();
    } catch {
      // Păstrăm rândul în editare pentru corectare sau reîncercare.
      toast.error("Modificările nu au putut fi salvate.");
    } finally {
      saving.current = false;
    }
  };
}
