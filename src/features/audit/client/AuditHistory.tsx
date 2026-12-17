"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import type { MRT_ColumnDef } from "material-react-table";
import axios from "axios";
import type { Dayjs } from "dayjs";
import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import ControlledDate from "@/shared/components/ui/ControlledDate";
import Table from "@/shared/components/ui/table/Table";
import Loader from "@/shared/components/ui/Loader";
import { useUsers } from "@/features/users/client/hooks/useUsers";
import { events, modules, type AuditRow } from "../events";

interface Filters {
  user: string;
  module: string;
  action: string;
  from: Dayjs | null;
  until: Dayjs | null;
}
const defaults: Filters = { user: "", module: "", action: "", from: null, until: null };
const moduleOptions = Object.entries(modules).map(([id, name]) => ({ id, name }));

export function AuditHistory({ userId }: { userId?: string }) {
  const users = useUsers();
  const { control, handleSubmit, reset, setError, clearErrors, formState: { errors } } =
    useForm<Filters>({ defaultValues: defaults });
  const selected = useWatch({ control, name: "module" });
  const actions = Object.entries(events).filter(([, [key]]) => !selected || key === selected)
    .map(([id, [, name]]) => ({ id, name }));
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const params = { ...filters, ...(userId && { user: userId }), page };
  const query = useQuery({
    queryKey: ["audit", params],
    queryFn: async ({ signal }) =>
      (await axios.get<{ rows: AuditRow[]; more: boolean }>("/api/audit", { params, signal })).data,
    retry: false,
    gcTime: 0,
  });

  // Includem întreaga zi finală în fusul orar al administratorului.
  const apply = handleSubmit(({ user, module, action, from, until }) => {
    clearErrors();
    if ((from && !from.isValid()) || (until && !until.isValid()) || (from && until && from.isAfter(until, "day"))) {
      setError("root", { message: "Verifică intervalul selectat." });
      return;
    }
    setFilters({
      user, module, action: actions.some(item => item.id === action) ? action : "",
      ...(from && { from: from.startOf("day").toISOString() }),
      ...(until && { until: until.add(1, "day").startOf("day").toISOString() }),
    });
    setPage(1);
  });

  // Numele sunt rezolvate la afișare, iar identificatorul istoric rămâne vizibil.
  const accounts = (users.data ?? []).map(({ id, name }) => ({ id, name: name + " (" + id + ")" }));
  const labels = new Map(accounts.map(({ id, name }) => [id, name]));
  const label = (id?: string) => id ? labels.get(id) ?? id : "—";
  const columns: MRT_ColumnDef<AuditRow>[] = [
    { accessorKey: "at", header: "Data și ora", Cell: ({ row }) => new Date(row.original.at).toLocaleString("ro-RO") },
    { id: "module", header: "Modul", accessorFn: row => modules[events[row.action][0]] },
    { id: "action", header: "Acțiune", accessorFn: row => events[row.action][1] },
    { id: "actor", header: "Autor", accessorFn: row => label(row.actor) },
    { id: "user", header: "Cont vizat", accessorFn: row => label(row.user) },
    { id: "details", header: "Detalii", size: 320, accessorFn: row =>
      [row.packageId  && "Pachet: " + row.packageId , ...row.changes].filter(Boolean).join(" · ") || "—",
      muiTableBodyCellProps: { sx: { whiteSpace: "normal", overflowWrap: "anywhere" } } },
  ];

  return <Stack spacing={1}>
    <Typography variant="body2">Istoricul include acțiunile efectuate de cont și cele care îl vizează.</Typography>
    <Box component="form" onSubmit={apply} sx={{ display: "grid", gap: 1,
      gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))" }}>
      {!userId && <ControlledAutocomplete name="user" label="Utilizator" control={control}
        options={accounts} optionLabel="name" />}
      <ControlledAutocomplete name="module" label="Modul" control={control} options={moduleOptions} optionLabel="name" />
      <ControlledAutocomplete name="action" label="Acțiune" control={control} options={actions} optionLabel="name" />
      <ControlledDate name="from" label="De la" control={control} />
      <ControlledDate name="until" label="Până la" control={control} />
      <Stack direction="row">
        <Button type="submit">Aplică</Button>
        <Button onClick={() => { reset(); setFilters({}); setPage(1); }}>Resetează</Button>
      </Stack>
    </Box>
    {errors.root && <Alert severity="warning">{errors.root.message}</Alert>}
    {users.isError && <Alert severity="warning">Numele conturilor nu sunt disponibile.</Alert>}
    {query.isError ? <Alert severity="error">Istoricul nu a putut fi încărcat.</Alert> :
      query.isPending ? <Loader /> : !query.data.rows.length ?
        <Alert severity="info">Nu există evenimente pentru filtrele selectate.</Alert> :
        <Table data={query.data.rows} columns={columns} tableCustomOptions={{
          enableEditing: false, enableRowActions: false, enableExpanding: false,
          enableClickToCopy: false, enableRowPinning: false, enableRowSelection: false,
          enableTopToolbar: false, enableBottomToolbar: false, enablePagination: false,
          enableSorting: false, enableColumnFilters: false,
          muiTableContainerProps: { sx: { maxHeight: userId ? "46vh" : "60vh", overflow: "auto" } },
        }} />}
    <Stack direction="row" alignItems="center" spacing={1}>
      <Button disabled={query.isFetching} onClick={() => query.refetch()}>Actualizează</Button>
      <Button disabled={page === 1 || query.isFetching} onClick={() => setPage(page - 1)}>Anterior</Button>
      <Typography>Pagina {page}</Typography>
      <Button disabled={!query.data?.more || query.isFetching} onClick={() => setPage(page + 1)}>Următor</Button>
    </Stack>
  </Stack>;
}
