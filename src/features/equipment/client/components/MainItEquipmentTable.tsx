"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";
import { Alert, Stack, Snackbar, Typography } from "@mui/material";
import { useEquipmentSelection } from "@/features/equipment/client/hooks/useEquipmentSelection";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";

import { statuses } from "@/features/equipment/types/equipmentAssignment.type";
import type { EquipmentSelectionCriteria } from "@/features/equipment/types/equipmentSelection.type";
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

  // Gestionăm avertismentul pentru depășirea limitei selecției.
  const [selectionLimitExceeded, setSelectionLimitExceeded] = useState(false);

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

  // Construim criteriile comune pentru interogarea inventarului
  // și selectarea tuturor rezultatelor filtrate.
  const selectionCriteria = useMemo<EquipmentSelectionCriteria>(
    () => ({
      search,
      filters: {
        ...apiColumnFilters,
        group: selected?.value,
        stockStatus: status ?? apiColumnFilters.stockStatus,
      },
    }),
    [search, apiColumnFilters, selected?.value, status],
  );

  // Solicităm pagina curentă folosind aceleași criterii
  // care vor fi utilizate pentru selecția globală.
  const { data, isLoading, isFetching, isPlaceholderData, isError } =
    useEquipmentList({
      page,
      pageSize,
      sortBy,
      sortDirection,
      ...selectionCriteria,
    });

  // Păstrăm referința stabilă a rezultatelor.
  const rows = data?.data ?? EMPTY_ROWS;

  // Gestionăm selecția explicită și selecția globală.
  const {
    selection,
    rowSelection,
    onRowSelectionChange,
    selectedCount,
    selectedEquipment,
    isSelectionComplete,
    isAllMatching,
    isPageSelected,
    selectAllMatching,
    clearSelection,
    deselectRows,
  } = useEquipmentSelection(rows);

  // Determinăm numărul total al rezultatelor filtrate.
  const totalCount = data?.total ?? 0;

  // Selectăm toate rezultatele corespunzătoare criteriilor active.
  const handleSelectAllMatching = () => {
    // Prevenim utilizarea rezultatelor temporare sau incomplete.
    if (isFetching || isPlaceholderData || isError || totalCount === 0) {
      return;
    }

    // Eliminăm avertismentele selecției explicite.
    setSelectionLimitExceeded(false);

    // Memorăm criteriile și numărul rezultatelor.
    selectAllMatching(selectionCriteria, totalCount);
  };

  // Transmitem configurației tabelului informațiile necesare
  // pentru ambele moduri de selecție.
  const config = useMainItEquipmentTableConfig({
    selection,
    selectedCount,
    selectedEquipment,
    isSelectionComplete,
    totalCount,
    isPageSelected,
    onSelectAllMatching:
      isFetching || isPlaceholderData || isError
        ? undefined
        : handleSelectAllMatching,
    clearSelection,
    deselectRows,
  });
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
          rowCount: totalCount,

          onPaginationChange: setPagination,

          // Prevenim resetarea automată la primirea datelor.
          autoResetPageIndex: false,

          // Filtrarea globală este executată pe server.
          manualFiltering: true,
          enableGlobalFilter: true,

          // Resetăm pagina și selecția la modificarea căutării globale.
          onGlobalFilterChange: (updater) => {
            setGlobalFilter(updater);
            resetPage();
            clearSelection();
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

          // Resetăm pagina și selecția la modificarea filtrelor.
          onColumnFiltersChange: (updater) => {
            setColumnFilters(updater);
            resetPage();
            clearSelection();
          },

          enableHiding: false,

          // Controlăm paginarea, căutarea și indicatorii de încărcare.
          state: {
            ...config.state,
            pagination,
            sorting,
            columnFilters,
            globalFilter,
            rowSelection,
            showGlobalFilter: true,
            showProgressBars: isFetching,
            showSkeletons: isLoading,
          },

          // Păstrăm verificarea drepturilor individuale.
          enableEditing: (row) => can(user, device(row.original), "edit"),

          enableRowActions: rows.some((item) =>
            can(user, device(item), "edit"),
          ),

          // Checkbox-ul din antet selectează pagina curentă.
          selectAllMode: "page",

          // Gestionăm modificarea selecției în funcție de modul activ.
          onRowSelectionChange: (updater) => {
            // Selecția globală gestionează exclusiv excluderile.
            // Limita selecției explicite nu se aplică aici.
            if (isAllMatching) {
              onRowSelectionChange(updater);
              return;
            }

            // Determinăm selecția propusă pentru pagina curentă.
            const nextRowSelection =
              typeof updater === "function" ? updater(rowSelection) : updater;

            // Calculăm numărul selecțiilor înainte și după modificare.
            const currentPageCount =
              Object.values(rowSelection).filter(Boolean).length;

            const nextPageCount =
              Object.values(nextRowSelection).filter(Boolean).length;

            // Păstrăm selecțiile efectuate pe celelalte pagini.
            const nextTotal = selectedCount - currentPageCount + nextPageCount;

            // Aplicăm limita exclusiv selecției individuale.
            if (nextTotal > EQUIPMENT_BULK_LIMITS.MAX_EXPLICIT_SELECTION) {
              setSelectionLimitExceeded(true);
              return;
            }

            setSelectionLimitExceeded(false);
            onRowSelectionChange(nextRowSelection);
          },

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

      {/* Avertizare pentru depășirea limitei de selecție */}
      <Snackbar
        open={selectionLimitExceeded}
        autoHideDuration={4500}
        anchorOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") {
            setSelectionLimitExceeded(false);
          }
        }}
      >
        <Alert
          severity="warning"
          variant="filled"
          onClose={() => setSelectionLimitExceeded(false)}
          sx={{ width: "100%" }}
        >
          Poți selecta maximum {EQUIPMENT_BULK_LIMITS.MAX_EXPLICIT_SELECTION} de
          echipamente.
        </Alert>
      </Snackbar>
    </div>
  );
}
