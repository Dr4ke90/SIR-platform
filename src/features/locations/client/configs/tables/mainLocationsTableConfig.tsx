import type { MRT_TableOptions } from "material-react-table";

import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";

import { useCreateLocation } from "../../hooks/useCreateLocation";
import { useUpdateLocation } from "../../hooks/useUpdateLocation";

import type { Location } from "../../../types/location.type";

export function useMainLocationsTableConfig(): Partial<
  MRT_TableOptions<Location>
> {
  const create = useCreateLocation();
  const update = useUpdateLocation();

  return {
    createDisplayMode: "row",
    editDisplayMode: "row",

    enableEditing: true,
    enableRowActions: true,

    // Butonul standard de adăugare din toolbar.
    renderTopToolbarCustomActions: ({ table }) => (
      <TopToolbarActions table={table} />
    ),

    // Salvăm locația nouă.
    onCreatingRowSave: ({ values, exitCreatingMode }) => {
      if (create.isPending) return;

      create.mutate(
        {
          name: values.name,
        },
        {
          onSuccess: () => exitCreatingMode(),
        },
      );
    },

    // Salvăm modificările locației existente.
    onEditingRowSave: ({ row, values, exitEditingMode }) => {
      if (update.isPending) return;

      update.mutate(
        {
          id: row.original.id,
          payload: {
            name: values.name,
          },
        },
        {
          onSuccess: () => exitEditingMode(),
        },
      );
    },
  };
}
