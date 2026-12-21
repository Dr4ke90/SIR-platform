"use client";

import {
  stockLabel,
  statuses,
} from "@/features/equipment/types/equipmentAssignment.type";
import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert, Stack, Typography } from "@mui/material";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";
import {
  equipmentFilters,
  matchesGroup,
} from "../../constants/equipmentFilters";
import { useEquipment } from "../hooks/useEquipment";
import { useMainItEquipmentTableConfig } from "../configs/tables/itEquipmentMainTableConfig";
import { useItEquipmentMainTableColumnsConfig } from "../configs/columns/main/itEquipmentMainColumns";
import { useMainMobileDevColumnsConfig } from "../configs/columns/main/mobileDevColumnsConfig";
import Table from "@/shared/components/ui/table/Table";
import QuickFilters from "@/shared/components/ui/QuickFilters";
import Loader from "@/shared/components/ui/Loader";

export function MainItEquipmentTable() {
  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data, isLoading, isError } = useEquipment();
  const config = useMainItEquipmentTableConfig();
  const general = useItEquipmentMainTableColumnsConfig();
  const mobile = useMainMobileDevColumnsConfig();
  const status = params.get("status");
  const category = params.get("categorie");

  // Folosim numai echipamente vizibile pentru rezultate și contoare.
  const { filters, selected, rows } = useMemo(() => {
    const { available, selected } = equipmentFilters(user, category);
    const visible = (data ?? [])
      .filter((item) => can(user, device(item)))
      .filter(
        (item) =>
          !status ||
          ![...statuses, "Neclasificat"].includes(status) ||
          stockLabel(item) === status,
      )
      .sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
    const filters: { value: string; label: string; count: number }[] =
      available.map((group) => ({
        value: group.value,
        label: group.label,
        count: visible.filter((item) => matchesGroup(item, group)).length,
      }));
    if (available.length > 1)
      filters.unshift({
        value: "toate",
        label: "Toate",
        count: visible.length,
      });
    return {
      selected,
      filters,
      rows: selected
        ? visible.filter((item) => matchesGroup(item, selected))
        : visible,
    };
  }, [category, data, user, status]);

  if (isLoading) return <Loader />;
  if (isError)
    return (
      <Alert severity="error">Echipamentele nu au putut fi încărcate.</Alert>
    );
  if (!filters.length)
    return <Alert severity="info">Nu ai acces la echipamente.</Alert>;

  function select(value: string) {
    const query = new URLSearchParams(params.toString());
    if (value === "toate") query.delete("categorie");
    else query.set("categorie", value);
    router.replace(query.size ? pathname + "?" + query : pathname, {
      scroll: false,
    });
  }

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <Typography variant="h6" component="h1">
        {filters.length === 1 ? selected?.label : "Echipamente IT"}
      </Typography>
      {filters.length > 1 && (
        <QuickFilters
          label="Categorie echipament"
          items={filters}
          selected={selected?.value ?? "toate"}
          onSelect={select}
        />
      )}
      <Table
        key={(selected?.value ?? "toate") + (status ?? "")}
        columns={
          selected && selected.resource !== "equipment" ? mobile : general
        }
        data={rows}
        tableCustomOptions={{
          ...config,
          enableHiding: false,
          // În tabelul mixt dreptul de editare poate diferi de la un rând la altul.
          enableEditing: (row) => can(user, device(row.original), "edit"),
          enableRowActions: rows.some((item) =>
            can(user, device(item), "edit"),
          ),
          muiTableContainerProps: {
            sx: {
              overflow: "auto",
              height: "calc(100dvh - 310px)",
              minHeight: 220,
            },
          },
        }}
      />
    </Stack>
  );
}
