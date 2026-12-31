"use client";

import { useState, type ReactNode } from "react";

import { Alert } from "@mui/material";

import { useSearchParams } from "next/navigation";

import type {
  MRT_PaginationState,
  MRT_SortingState,
} from "material-react-table";

import Table from "@/shared/components/ui/table/Table";
import Modal from "@/shared/components/ui/Modal";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { useMovementList } from "@/features/movements/client/hooks/useMovementList";

import { getMovementFilter } from "@/features/movements/utils/movementFilters";

import { MOVEMENT_PAGINATION } from "@/features/movements/constants/movementQuery.constants";

import { useMovementMainTableColumnsConfig } from "@/features/movements/client/configs/columns/movementMainColumns";

import { useMovementMainTableConfig } from "@/features/movements/client/configs/tables/movementMainTableConfig";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

import type { MovementClientQuery } from "@/features/movements/types/movementQuery.type";

interface MainMovementTableProps {
  children?: ReactNode;
}

// Păstrăm o referință stabilă atunci când nu există rezultate.
const EMPTY_MOVEMENTS: MovementListItem[] = [];

// Identificăm categoria selectată din navbar.
export const MainMovementTable = ({
  children,
}: Readonly<MainMovementTableProps>) => {
  const params = useSearchParams();

  const selectedFilter = getMovementFilter(params.get("categorie"));

  // Transferurile necesită filtrarea simultană
  // după mai multe tipuri de documente.
  if (selectedFilter.types.length > 1) {
    return (
      <Alert severity="info">
        Filtrarea transferurilor va fi disponibilă în curând.
      </Alert>
    );
  }

  return (
    <MovementTableContent
      key={selectedFilter.key}
      movementType={selectedFilter.types[0]}
    >
      {children}
    </MovementTableContent>
  );
};

interface MovementTableContentProps {
  movementType?: MovementListItem["type"];
  children?: ReactNode;
}

// Gestionăm tabelul paginat pentru categoria selectată.
function MovementTableContent({
  movementType,
  children,
}: Readonly<MovementTableContentProps>) {
  const allowed = usePermissions();

  // Verificăm dreptul de creare a predărilor.
  const canCreate = allowed("handovers", "create");

  // Paginarea MRT începe de la zero.
  const [pagination, setPagination] = useState<MRT_PaginationState>({
    pageIndex: 0,
    pageSize: MOVEMENT_PAGINATION.DEFAULT_PAGE_SIZE,
  });

  // Afișăm implicit documentele cele mai recente.
  const [sorting, setSorting] = useState<MRT_SortingState>([
    {
      id: "date",
      desc: true,
    },
  ]);

  const activeSort = sorting[0];

  // Construim interogarea pentru pagina curentă.
  const query: MovementClientQuery = {
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,

    sortBy: activeSort?.id === "id" ? "id" : "date",

    sortDirection: activeSort ? (activeSort.desc ? "desc" : "asc") : "desc",

    filters: movementType ? { type: movementType } : {},
  };

  // Încărcăm exclusiv documentele paginii curente.
  const { data, isLoading, isFetching, isError } = useMovementList(query);

  const columns = useMovementMainTableColumnsConfig();

  const tableConfig = useMovementMainTableConfig({
    canCreate,
  });

  return (
    <Modal>
      {/* Afișăm eventualele erori de încărcare */}
      {isError && (
        <Alert severity="error" className="mb-2">
          Procesele-verbale nu au putut fi încărcate.
        </Alert>
      )}

      <Table<MovementListItem>
        columns={columns}
        data={data?.data ?? EMPTY_MOVEMENTS}
        tableCustomOptions={{
          ...tableConfig,

          // Identificăm fiecare document prin ID-ul său.
          getRowId: (row) => row.id,

          // Paginarea și sortarea sunt efectuate pe server.
          manualPagination: true,
          manualSorting: true,
          manualFiltering: true,

          // Dezactivăm temporar filtrele locale până la
          // conectarea acestora la interogările serverului.
          enableGlobalFilter: false,
          enableColumnFilters: false,

          // API-ul acceptă un singur criteriu de sortare.
          enableMultiSort: false,
          enableSortingRemoval: false,

          // Numărul total de documente autorizate.
          rowCount: data?.total ?? 0,

          onPaginationChange: setPagination,

          // Revenim la prima pagină când se schimbă sortarea.
          onSortingChange: (updater) => {
            setSorting(updater);

            setPagination((previous) => ({
              ...previous,
              pageIndex: 0,
            }));
          },

          state: {
            ...tableConfig.state,

            pagination,
            sorting,

            isLoading,
            showProgressBars: isFetching && !isLoading,
          },
        }}
      />

      {/* Ferestrele asociate operațiunilor din tabel */}
      {children}
    </Modal>
  );
}

export default MainMovementTable;
