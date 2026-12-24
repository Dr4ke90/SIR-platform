import type { MRT_TableOptions } from "material-react-table";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import { useCreateDepartment } from "../../hooks/useCreateDepartment";
import { useUpdateDepartment } from "../../hooks/useUpdateDepartment";
import type { Department } from "../../../types/department.type";

export function useMainDepartmentsTableConfig(): Partial<
  MRT_TableOptions<Department>
> {
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  return {
    createDisplayMode: "row",
    editDisplayMode: "row",
    enableEditing: true,
    enableRowActions: true,
    renderTopToolbarCustomActions: ({ table }) => (
      <TopToolbarActions table={table} />
    ),
    // Păstrăm rândul deschis dacă serverul respinge denumirea.
    onCreatingRowSave: ({ values, exitCreatingMode }) => {
      if (!create.isPending)
        create.mutate(
          { name: values.name },
          { onSuccess: () => exitCreatingMode() },
        );
    },
    
    onEditingRowSave: ({ row, values, exitEditingMode }) => {
      if (!update.isPending)
        update.mutate(
          { id: row.original.id, payload: { name: values.name } },
          { onSuccess: () => exitEditingMode() },
        );
    },
  };
}
