import type { MRT_TableOptions } from "material-react-table";

import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";

import { useCreateStockroom } from "../../hooks/useCreateStockroom";

import type { Stockroom } from "../../../types/stockroom.type";
import { useUpdateStockroom } from "../../hooks/useUpdateStockroom";

export function useMainStockroomsTableConfig(): Partial<
  MRT_TableOptions<Stockroom>
> {
  const create = useCreateStockroom();
  const update = useUpdateStockroom();

  return {
    createDisplayMode: "row",
    editDisplayMode: "row",

    enableEditing: true,
    enableRowActions: true,

    // Butonul standard de adăugare.
    renderTopToolbarCustomActions: ({ table }) => (
      <TopToolbarActions table={table} />
    ),

    // Salvăm gestiunea nouă și închidem rândul doar la succes.
    onCreatingRowSave: ({ values, exitCreatingMode }) => {
      if (create.isPending) return;

      create.mutate(
        {
          name: values.name,
          departmentId: values.departmentId,
          locationId: values.locationId,
          managerId: values.managerId,
          accountId: values.accountId,
        },
        {
          onSuccess: () => exitCreatingMode(),
        },
      );
    },

    onEditingRowSave: ({ row, values, exitEditingMode }) => {
      if (update.isPending) return;

      update.mutate(
        {
          id: row.original.id,
          payload: {
            action: "updateDetails",
            name: values.name,
            departmentId: values.departmentId,
            locationId: values.locationId,
          },
        },
        {
          onSuccess: () => exitEditingMode(),
        },
      );
    },
  };
}
