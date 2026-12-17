"use client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import LinkedTable from "@/shared/components/ui/table/LinkedTable";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useHandoversMainColumnsConfig } from "@/features/handovers/client/configs/columns/main/handoverColumnsConfig";
import { useReturnSheets } from "@/features/returns/client/hooks/useReturnSheets";
import { useHandoversMainTableConfig } from "@/features/handovers/client/configs/tables/handoversMainTableConfig";

export const MainRetunSheetTable = () => {
  const { data, isLoading, isError } = useReturnSheets();
  const mainTableConfig = useTableAccess("returns", useHandoversMainTableConfig());
  const mainTableColumns = useHandoversMainColumnsConfig();

  if (isLoading) {
    return <Loader />;
  }

  if (isError)
    return (
      <Box
        className="flex items-center justify-center font-bold"
        sx={{ height: "calc(100vh - 80px)" }}
      >
        Ceva nu a mers bine
      </Box>
    );

  return (
    <LinkedTable
      columns={mainTableColumns}
      data={data?.slice().reverse() ?? []}
      tableCustomOptions={mainTableConfig}
    />
  );
};
