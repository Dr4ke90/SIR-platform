"use client";
import { useMemo } from "react";
import { useItEquipmentMainTableColumnsConfig } from "./itEquipmentMainColumns";

// Categoria este deja selectată pentru telefoane și tablete.
export function useMainMobileDevColumnsConfig() {
  const columns = useItEquipmentMainTableColumnsConfig();
  return useMemo(()=>columns.filter(column=>column.accessorKey!=="type"),[columns]);
}
