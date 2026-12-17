import { MRT_RowData, MRT_TableOptions } from "material-react-table";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import RowActions from "@/shared/components/layout/RowActions";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import useUpdateModalTable from "@/shared/hooks/rows/useUpdateModalTable";

export const useModalTableConfig = (): Partial<
  MRT_TableOptions<Partial<EquipmentType>>
> => {
  const { update } = useUpdateModalTable();

  return {
    ...detailsTableConfig,

    muiEditTextFieldProps: ({ cell, row, table }) => ({
      onBlur: (event) => {
        const newValue = event.target.value;
        const columnId = cell.column.id;

        if (cell.getValue() === newValue) {
          return;
        }

        update(row?.id, columnId, newValue);
      },
    }),

    editDisplayMode: "table",
    enableRowActions: true,
    enableEditing: true,
    muiTableContainerProps: {
      sx: {
        height: "63vh",
      },
    },

    muiTableHeadCellProps: {
      sx: {
        border: "1px black",
        fontSize: "0.8rem",
        alignContent: "center",
      },
    },

    muiTableBodyCellProps: {
      sx: {
        fontSize: "0.8rem",
      },
    },

    displayColumnDefOptions: {
      "mrt-row-actions": {
        header: "Act.",
        muiTableBodyCellProps: {
          sx: {
            textAlign: "center",
          },
        },
      },
    },

    renderRowActions: ({ row }: { row: MRT_RowData }) => (
      <RowActions row={row} />
    ),
  };
};
