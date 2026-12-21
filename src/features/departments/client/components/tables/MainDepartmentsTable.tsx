"use client";
import { Alert } from "@mui/material";
import Table from "@/shared/components/ui/table/Table";
import Loader from "@/shared/components/ui/Loader";
import { useDepartments } from "../../hooks/useDepartments";
import { columns } from "../../configs/columns/main/departmentsColumnsConfig";
import { useMainDepartmentsTableConfig } from "../../configs/tables/mainDepartmentsTableConfig";

export default function MainDepartmentsTable() {
  const {data,isLoading,isError} = useDepartments();
  const config = useMainDepartmentsTableConfig();
  if (isLoading) return <Loader/>;
  if (isError) return <Alert severity="error">Departamentele nu au putut fi încărcate.</Alert>;
  return <Table columns={columns} data={data ?? []} tableCustomOptions={config}/>;
}
