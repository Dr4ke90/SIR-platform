"use client";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import Table from "@/shared/components/ui/table/Table";
import { Box } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { useMainMobileDevColumnsConfig } from "@/features/equipment/client/configs/columns/main/mobileDevColumnsConfig";
import { useMainItEquipmentTableConfig } from "@/features/equipment/client/configs/tables/itEquipmentMainTableConfig";

export const MainMobilePhonesTable = () => {
  const { data, isLoading, isError } = useEquipment();
  const mainTableConfig = useTableAccess("phones", useMainItEquipmentTableConfig());
  const mainTableColumns = useMainMobileDevColumnsConfig();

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

  const filteredEquipments =
    data?.filter((eq) => eq.category === "Telefoane") ?? [];

  return (
    <Table
      columns={mainTableColumns}
      data={filteredEquipments?.slice().reverse() ?? []}
      tableCustomOptions={mainTableConfig}
    />
  );
};
