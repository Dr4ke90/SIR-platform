"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Alert, Stack, Typography } from "@mui/material";

import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";

import { statuses } from "@/features/equipment/types/equipmentAssignment.type";

import type { EquipmentStatusFilter } from "@/features/equipment/types/equipmentQuery.type";

import type { EquipmentGroup } from "@/features/equipment/constants/equipmentFilters";

import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

import { equipmentFilters } from "@/features/equipment/constants/equipmentFilters";

import { useEquipmentList } from "../hooks/useEquipmentList";
import { useEquipmentStatistics } from "../hooks/useEquipmentStatistics";
import { useEquipmentPagination } from "../hooks/useEquipmentPagination";
import { EQUIPMENT_GLOBAL_SEARCH_CONFIG } from "@/features/equipment/constants/equipmentSearch.constants";
import { useMainItEquipmentTableConfig } from "../configs/tables/itEquipmentMainTableConfig";
import { useItEquipmentMainTableColumnsConfig } from "../configs/columns/main/itEquipmentMainColumns";
import { useMainMobileDevColumnsConfig } from "../configs/columns/main/mobileDevColumnsConfig";
import Table from "@/shared/components/ui/table/Table";
import QuickFilters from "@/shared/components/ui/QuickFilters";
import Loader from "@/shared/components/ui/Loader";
import { buildEquipmentColumnFilters } from "@/features/equipment/client/utils/buildEquipmentColumnFilters";
import type {
  MRT_SortingState,
  MRT_ColumnFiltersState,
} from "material-react-table";

import {
  EQUIPMENT_PAGINATION_CONFIG,
  EQUIPMENT_SORT_FIELDS,
} from "@/features/equipment/constants/equipmentQuery.constants";

// Statusurile acceptate în parametrii URL.
const AVAILABLE_STATUSES: readonly EquipmentStatusFilter[] = [
  ...statuses,
  "Neclasificat",
];

// Lista goală stabilă utilizată înaintea primirii rezultatelor.
const EMPTY_ROWS: EquipmentListItem[] = [];

// ============================================================
// PAGINA PRINCIPALĂ A INVENTARULUI
// ============================================================

export function MainItEquipmentTable() {
  const { user, authChecked } = useUser();

  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Citim filtrele rapide din URL.
  const category = params.get("categorie");
  const statusParam = params.get("status");

  const status = AVAILABLE_STATUSES.find((value) => value === statusParam);

  // Determinăm categoriile disponibile utilizatorului.
  const { available, selected } = useMemo(
    () => equipmentFilters(user, category),
    [user, category],
  );

  // Statisticile sunt independente de pagina tabelului.
  const { data: statistics, isError: statisticsError } =
    useEquipmentStatistics();

  // Construim contoarele filtrelor rapide din rezultatele agregate.
  const filters = useMemo(() => {
    const items: {
      value: string;
      label: string;
      count?: number;
    }[] = available.map((group) => {
      const groupStatistics = statistics?.groups[group.value];

      return {
        value: group.value,
        label: group.label,
        count: status
          ? groupStatistics?.statuses[status]
          : groupStatistics?.total,
      };
    });

    // Afișăm filtrul general doar pentru mai multe categorii.
    if (available.length > 1) {
      items.unshift({
        value: "toate",
        label: "Toate",
        count: status ? statistics?.statuses[status] : statistics?.total,
      });
    }

    return items;
  }, [available, statistics, status]);

  // Actualizăm categoria păstrând ceilalți parametri URL.
  function select(value: string) {
    const query = new URLSearchParams(params.toString());

    if (value === "toate") {
      query.delete("categorie");
    } else {
      query.set("categorie", value);
    }

    router.replace(query.size ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  if (!authChecked) {
    return <Loader />;
  }

  if (!filters.length) {
    return <Alert severity="info">Nu ai acces la echipamente.</Alert>;
  }

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <Typography variant="h6">
        {filters.length === 1 ? selected?.label : "Echipamente IT"}
      </Typography>

      {/* Filtrele rapide ale inventarului */}
      {filters.length > 1 && (
        <QuickFilters
          label="Categorie echipament"
          items={filters}
          selected={selected?.value ?? "toate"}
          onSelect={select}
        />
      )}

      {/* O eroare a statisticilor nu blochează tabelul */}
      {statisticsError && (
        <Alert severity="warning">
          Statisticile inventarului nu au putut fi încărcate.
        </Alert>
      )}

      {/* Resetăm paginarea la schimbarea filtrelor rapide */}
      <PaginatedEquipmentTable
        key={`${selected?.value ?? "toate"}-${status ?? ""}`}
        selected={selected}
        status={status}
      />
    </Stack>
  );
}

// ============================================================
// TABELUL PAGINAT
// ============================================================

interface PaginatedEquipmentTableProps {
  selected?: EquipmentGroup;
  status?: EquipmentStatusFilter;
}

function PaginatedEquipmentTable({
  selected,
  status,
}: Readonly<PaginatedEquipmentTableProps>) {
  const { user } = useUser();

  // Configurația existentă a tabelului și coloanelor.
  const config = useMainItEquipmentTableConfig();
  const general = useItEquipmentMainTableColumnsConfig();
  const mobile = useMainMobileDevColumnsConfig();

  // Selectăm configurația coloanelor în funcție de categorie.
  // Statusul selectat din navbar are prioritate.
  const columns = useMemo(() => {
    const baseColumns =
      selected && selected.resource !== "equipment" ? mobile : general;

    return baseColumns.map((column) =>
      column.id === "stockStatus"
        ? {
            ...column,
            enableColumnFilter: !status,
          }
        : column,
    );
  }, [selected, mobile, general, status]);

  // Gestionăm paginarea controlată.
  const { pagination, setPagination, page, pageSize, resetPage } =
    useEquipmentPagination();

  // Gestionăm căutarea globală a echipamentelor.
  const [globalFilter, setGlobalFilter] = useState<string | undefined>("");

  // Gestionăm filtrele individuale ale coloanelor.
  const [columnFilters, setColumnFilters] = useState<MRT_ColumnFiltersState>(
    [],
  );

  // Transformăm filtrele MRT în parametri acceptați de API.
  const apiColumnFilters = useMemo(
    () => buildEquipmentColumnFilters(columnFilters),
    [columnFilters],
  );

  // Gestionăm sortarea controlată a inventarului.
  const [sorting, setSorting] = useState<MRT_SortingState>([
    {
      id: EQUIPMENT_PAGINATION_CONFIG.defaultSortField,
      desc: EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection === "desc",
    },
  ]);

  // Acceptăm exclusiv coloanele suportate de server.
  const sortBy =
    EQUIPMENT_SORT_FIELDS.find((field) => field === sorting[0]?.id) ??
    EQUIPMENT_PAGINATION_CONFIG.defaultSortField;

  // Determinăm direcția sortării.
  const sortDirection = sorting.length
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection;

  // Normalizăm textul înainte de trimiterea către server.
  const normalizedSearch = globalFilter?.trim() ?? "";

  const search =
    normalizedSearch.length >= EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH
      ? normalizedSearch
      : undefined;

  // Solicităm exclusiv pagina curentă și filtrele active.
  const { data, isLoading, isFetching, isPlaceholderData, isError } =
    useEquipmentList({
      page,
      pageSize,
      search,
      sortBy,
      sortDirection,
      filters: {
        ...apiColumnFilters,
        group: selected?.value,
        stockStatus: status ?? apiColumnFilters.stockStatus,
      },
    });

  // Păstrăm referința stabilă a rezultatelor.
  const rows = data?.data ?? EMPTY_ROWS;

  return (
    <div inert={isPlaceholderData} aria-busy={isFetching}>
      {isError && (
        <Alert severity="error">Echipamentele nu au putut fi încărcate.</Alert>
      )}
      <Table<EquipmentListItem>
        columns={columns}
        data={rows}
        tableCustomOptions={{
          ...config,

          // Paginarea este executată pe server.
          manualPagination: true,
          rowCount: data?.total ?? 0,

          onPaginationChange: setPagination,

          // Prevenim resetarea automată la primirea datelor.
          autoResetPageIndex: false,

          // Filtrarea globală este executată pe server.
          manualFiltering: true,
          enableGlobalFilter: true,

          // Revenim la prima pagină când se modifică textul căutat.
          onGlobalFilterChange: (updater) => {
            setGlobalFilter(updater);
            resetPage();
          },

          // Sortarea se execută pe server înaintea paginării.
          manualSorting: true,
          enableSorting: true,

          // API-ul acceptă o singură coloană de sortare.
          enableMultiSort: false,
          enableSortingRemoval: false,

          // Revenim la prima pagină când se schimbă sortarea.
          onSortingChange: (updater) => {
            setSorting(updater);
            resetPage();
          },

          // Activăm filtrarea individuală pe coloane.
          enableColumnFilters: true,

          // Revenim la prima pagină când filtrele se modifică.
          onColumnFiltersChange: (updater) => {
            setColumnFilters(updater);
            resetPage();
          },

          enableHiding: false,

          // Controlăm paginarea, căutarea și indicatorii de încărcare.
          state: {
            ...config.state,
            pagination,
            sorting,
            columnFilters,
            globalFilter,
            showGlobalFilter: true,
            showProgressBars: isFetching,
            showSkeletons: isLoading,
          },

          // Păstrăm verificarea drepturilor individuale.
          enableEditing: (row) => can(user, device(row.original), "edit"),

          enableRowActions: rows.some((item) =>
            can(user, device(item), "edit"),
          ),

          // Selecția integrală privește momentan pagina curentă.
          selectAllMode: "page",

          // Păstrăm dimensiunile existente ale tabelului.
          muiTableContainerProps: {
            sx: {
              overflow: "auto",
              height: "calc(100dvh - 310px)",
              minHeight: 220,
            },
          },
        }}
      />
    </div>
  );
}
