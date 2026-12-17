"use Client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import Table from "@/shared/components/ui/table/Table";
import { useRequirementData } from "@/features/requirements/client/hooks/useRequirementData";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useMainRequirementColumnsConfig } from "@/features/requirements/client/configs/columns/main/requirementColumnsConfig";
import { useRequirementMainTableConfig } from "@/features/requirements/client/configs/tables/requirementMainTableConfig";

export const MainRequirementTable = () => {
  const { data, isLoading, isError } = useRequirementData();
  const mainTableConfig = useTableAccess("requirements", useRequirementMainTableConfig());
  const mainTableColumsConfig = useMainRequirementColumnsConfig();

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
    <Table
      columns={mainTableColumsConfig}
      data={data?.slice().reverse() ?? []}
      tableCustomOptions={mainTableConfig}
    />
  );
};
