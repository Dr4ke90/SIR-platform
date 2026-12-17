"use client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import LinkedTable from "@/shared/components/ui/table/LinkedTable";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useMainEmployeesTableColumsConfig } from "@/features/employees/client/configs/columns/main/employeesColumsConfig";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useMainEmployeesTableConfig } from "@/features/employees/client/configs/tables/mainEmployeesTableConfig";

export const MainEmployeesTable = () => {
  const { data, isLoading, isError } = useEmployees();
  const mainTableConfig = useTableAccess(
    "employees",
    useMainEmployeesTableConfig(),
  );
  const mainTableColumsConfig = useMainEmployeesTableColumsConfig();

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

  const reverseData = data!.slice().reverse();

  return (
    <LinkedTable
      columns={mainTableColumsConfig}
      data={reverseData}
      tableCustomOptions={mainTableConfig}
    />
  );
};
