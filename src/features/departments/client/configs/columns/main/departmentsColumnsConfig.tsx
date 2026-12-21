import type { MRT_ColumnDef } from "material-react-table";
import type { Department } from "../../../../types/department.type";

export const columns: MRT_ColumnDef<Department>[] = [
  { accessorKey: "name", header: "Denumire", muiEditTextFieldProps: { required: true } },
];
