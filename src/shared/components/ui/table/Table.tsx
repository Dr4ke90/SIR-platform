"use no memo";
import {
  MaterialReactTable,
  MRT_ColumnDef,
  MRT_RowData,
  MRT_TableOptions,
  useMaterialReactTable,
} from "material-react-table";
import { DEFAULT_CONFIG } from "@/shared/components/ui/table/tableDefaultConfig";
import { useState } from "react";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import PushPinIcon from "@mui/icons-material/PushPin";

import {
  DEFAULT_PAGE_INDEX,
  DEFAULT_PAGE_SIZE,
} from "@/shared/constants/pagination.constants";

export interface CustomTableProps<T extends MRT_RowData> {
  columns: MRT_ColumnDef<T>[];
  data: T[];
  tableCustomOptions?: Partial<MRT_TableOptions<T>>;
}

export const Table = <T extends Record<string, any>>({
  columns,
  data,
  tableCustomOptions,
}: Readonly<CustomTableProps<T>>) => {
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});

  // Verificăm dacă selecția este gestionată de componenta părinte.
  const isSelectionControlled =
    tableCustomOptions?.state?.rowSelection !== undefined &&
    tableCustomOptions?.onRowSelectionChange !== undefined;

  // Inițializăm paginarea folosind configurația comună.
  const [pagination, setPagination] = useState({
    pageIndex: DEFAULT_PAGE_INDEX,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  // Construim o singură dată configurația implicită la fiecare randare.
  const defaultConfig = DEFAULT_CONFIG<T>();
  const table = useMaterialReactTable<T>({
    columns,
    data,

    ...defaultConfig,
    ...tableCustomOptions,

    // Combinăm starea internă cu starea controlată din exterior.
    // Păstrăm compatibilitatea cu tabelele existente.
    state: {
      ...defaultConfig.state,

      pagination,
      rowSelection,

      ...tableCustomOptions?.state,
    },

    initialState: {
      ...defaultConfig.initialState,
      ...tableCustomOptions?.initialState,
    },

    // Gestionăm selectarea prin click pe rând.
    // Păstrăm comportamentul existent pentru tabelele necontrolate.
    muiTableBodyRowProps: ({ row }) => ({
      onClick: () => {
        if (isSelectionControlled) {
          if (row.getCanSelect()) {
            row.toggleSelected();
          }

          return;
        }

        setRowSelection({
          [row.id]: !rowSelection[row.id],
        });
      },

      selected: row.getIsSelected(),

      sx: {
        cursor: "pointer",
      },
    }),

    // Permitem controlarea paginării din componenta părinte.
    // Tabelele fără paginare externă folosesc starea locală.
    onPaginationChange: tableCustomOptions?.onPaginationChange ?? setPagination,

    // Permitem controlarea selecției din componenta părinte.
    // Tabelele fără selecție externă folosesc starea locală.
    onRowSelectionChange: isSelectionControlled
      ? tableCustomOptions?.onRowSelectionChange
      : setRowSelection,

    muiTableContainerProps: {
      ...defaultConfig.muiTableContainerProps,
      ...tableCustomOptions?.muiTableContainerProps,
    },

    displayColumnDefOptions: {
      ...defaultConfig.displayColumnDefOptions,
      ...tableCustomOptions?.displayColumnDefOptions,

      "mrt-row-expand": {
        ...defaultConfig.displayColumnDefOptions?.["mrt-row-expand"],
        ...tableCustomOptions?.displayColumnDefOptions?.["mrt-row-expand"],

        Header: <UnfoldMoreIcon fontSize="small" titleAccess="Expand" />,
      },

      "mrt-row-pin": {
        ...defaultConfig.displayColumnDefOptions?.["mrt-row-pin"],
        ...tableCustomOptions?.displayColumnDefOptions?.["mrt-row-pin"],

        Header: <PushPinIcon fontSize="small" titleAccess="Pin" />,
      },
    },
  });

  return <MaterialReactTable table={table} />;
};

export default Table;
