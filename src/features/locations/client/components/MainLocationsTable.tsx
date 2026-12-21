"use client";

import { Alert } from "@mui/material";

import Table from "@/shared/components/ui/table/Table";
import Loader from "@/shared/components/ui/Loader";

import { useLocations } from "../hooks/useLocations";
import { columns } from "../configs/columns/main/locationsColumnsConfig";
import { useMainLocationsTableConfig } from "../configs/tables/mainLocationsTableConfig";

export default function MainLocationsTable() {
  const { data, isLoading, isError } = useLocations();

  const config = useMainLocationsTableConfig();

  if (isLoading) return <Loader />;

  if (isError) {
    return <Alert severity="error">Locațiile nu au putut fi încărcate.</Alert>;
  }

  return (
    <Table columns={columns} data={data ?? []} tableCustomOptions={config} />
  );
}
