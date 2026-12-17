"use client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import LinkedTable from "@/shared/components/ui/table/LinkedTable";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useEntriesMainTableConfig } from "@/features/entries/client/configs/tables/entriesMainTableConfig";
import { useAllEntries } from "@/features/entries/client/hooks/useAllEntries";
import { useEntriesMainTableColumnsConfig } from "@/features/entries/client/configs/columns/main/entriesColumnsConfig";

export const MainEntriesTable = () => {
  const { data, isLoading, isError } = useAllEntries();
  const mainTableConfig = useTableAccess("entries", useEntriesMainTableConfig());
  const mainTableColumns = useEntriesMainTableColumnsConfig();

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
