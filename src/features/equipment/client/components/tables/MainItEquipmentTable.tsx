"use client";

import { device } from "@/features/permissions/policy";
import { useTableAccess } from "@/features/permissions/client/useTableAccess";
import { Box } from "@mui/material";
import Table from "@/shared/components/ui/table/Table";
import Loader from "@/shared/components/ui/Loader";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { useMainItEquipmentTableConfig } from "@/features/equipment/client/configs/tables/itEquipmentMainTableConfig";
import { useItEquipmentMainTableColumnsConfig } from "@/features/equipment/client/configs/columns/main/itEquipmentMainColumns";
import { useEquipmentFilter } from "@/features/equipment/client/contexts/EquipmentFilterContext";
import { useEffect, useMemo } from "react";

export const MainItEquipmentTable = () => {
  const { data, isLoading, isError } = useEquipment();
  const mainTableConfig = useTableAccess("equipment", useMainItEquipmentTableConfig());
  const mainTableColumns = useItEquipmentMainTableColumnsConfig();
  const { selectedGroup } = useEquipmentFilter();

  const filteredData = useMemo(() => {
    return (data ?? [])
      .filter((item) => device(item) === "equipment")
      .filter((item) =>
        selectedGroup === "Toate"
          ? item.category !== "Tablete"
          : item.category === selectedGroup,
      )
      .sort((a, b) =>
        a.id.localeCompare(b.id, undefined, {
          numeric: true,
        }),
      );
  }, [data, selectedGroup]);

  useEffect(() => console.log(selectedGroup), [selectedGroup]);

  if (isLoading) {
    return <Loader />;
  }

  if (isError) {
    return (
      <Box className="flex h-[calc(100vh-80px)] w-full items-center justify-center font-bold">
        Ceva nu a mers bine
      </Box>
    );
  }

  return (
    <Box className="w-full min-w-0 max-w-full overflow-hidden">
      <Table
        columns={mainTableColumns}
        data={filteredData?.slice().reverse() ?? []}
        tableCustomOptions={mainTableConfig}
      />
    </Box>
  );
};
