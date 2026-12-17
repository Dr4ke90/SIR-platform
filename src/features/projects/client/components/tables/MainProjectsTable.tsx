"use client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import LinkedTable from "@/shared/components/ui/table/LinkedTable";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useMainProjectsTableConfig } from "@/features/projects/client/configs/tables/projectsMainTableConfig";
import { useMainProjectsTableColumnsConfig } from "@/features/projects/client/configs/columns/main/projectsColumnsConfig";

export const MainProjectsTable = () => {
  const { data, isLoading, isError } = useProjects();
  const mainTableConfig = useTableAccess("projects", useMainProjectsTableConfig());
  const mainTableColumnsConfig = useMainProjectsTableColumnsConfig();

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
      columns={mainTableColumnsConfig}
      data={data!}
      tableCustomOptions={mainTableConfig}
    />
  );
};
