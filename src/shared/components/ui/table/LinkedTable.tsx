"use client";

import { useSearchParams } from "next/navigation";
import type { MRT_RowData } from "material-react-table";
import Table, { type CustomTableProps } from "./Table";

// Lista principală preia ID-ul din link. Tabelele interne păstrează filtrele proprii.
export default function LinkedTable<T extends MRT_RowData>({ tableCustomOptions, ...props }: CustomTableProps<T>) {
  const id = useSearchParams().get("id");
  return (
    <Table {...props} key={id ?? ""} tableCustomOptions={id ? {
      ...tableCustomOptions,
      initialState: { ...tableCustomOptions?.initialState, globalFilter: id },
    } : tableCustomOptions} />
  );
}
