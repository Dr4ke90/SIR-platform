import type { MRT_ColumnDef } from "material-react-table";
import type { Location } from "../../../../types/location.type";

export const columns: MRT_ColumnDef<Location>[] = [
  { accessorKey: "name", header: "Denumire", muiEditTextFieldProps: { required: true } },
];
