"use client";

import { Alert } from "@mui/material";

import Table from "@/shared/components/ui/table/Table";
import Loader from "@/shared/components/ui/Loader";

import { useStockrooms } from "../hooks/useStockrooms";
import { useColumns } from "../configs/columns/main/stockroomsColumnsConfig";
import { useMainStockroomsTableConfig } from "../configs/tables/mainStockroomsTableConfig";

export default function MainStockroomsTable() {
  const { data, isLoading, isError } = useStockrooms();

  const columns = useColumns();
  const config = useMainStockroomsTableConfig();

  if (isLoading) return <Loader />;

  if (isError) {
    return <Alert severity="error">Gestiunile nu au putut fi încărcate.</Alert>;
  }

  return (
    <Table columns={columns} data={data ?? []} tableCustomOptions={config} />
  );
}
