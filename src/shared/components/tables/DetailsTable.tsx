import { Box } from "@mui/material";
import type { MRT_ColumnDef } from "material-react-table";
import { useMemo } from "react";

import Table from "@/shared/components/ui/table/Table";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";

interface DetailsTableProps {
  columns: MRT_ColumnDef<any>[];
  data: any[];
}

export const DetailsTable = ({ columns, data }: DetailsTableProps) => {
  const sortedData = useMemo(() => {
    return [...data].sort((a, b) => {
      const parseDate = (date: string) => {
        const [day, month, year] = date
          .split("/")
          .map((value) => Number(value.trim()));

        return new Date(year, month - 1, day).getTime();
      };

      return parseDate(b.date) - parseDate(a.date);
    });
  }, [data]);

  if (columns.length === 0) {
    return (
      <Box className="flex h-full w-full items-center justify-center font-bold">
        Coloanele tabelului nu sunt configurate.
      </Box>
    );
  }

  if (data.length === 0) {
    return (
      <Box className="flex h-full w-full items-center justify-center font-bold">
        Nu există date disponibile.
      </Box>
    );
  }

  return (
    <Box className="w-full min-w-0 overflow-hidden">
      <Table
        columns={columns}
        data={sortedData}
        tableCustomOptions={{
          ...detailsTableConfig,
          initialState: {
            ...detailsTableConfig.initialState,
            sorting: [],
          },
        }}
      />
    </Box>
  );
};
