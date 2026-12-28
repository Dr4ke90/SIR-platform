"use client";

import { useState } from "react";

import type { MRT_PaginationState } from "material-react-table";

import {
  DEFAULT_PAGE_INDEX,
  DEFAULT_PAGE_SIZE,
} from "@/shared/constants/pagination.constants";

/**
 * Gestionează paginarea controlată a inventarului.
 * MRT utilizează indexarea de la zero, iar API-ul de la unu.
 */
export function useEquipmentPagination() {
  const [pagination, setPagination] = useState<MRT_PaginationState>({
    pageIndex: DEFAULT_PAGE_INDEX,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  // Revenim la prima pagină fără modificarea dimensiunii.
  function resetPage() {
    setPagination((previous) =>
      previous.pageIndex === DEFAULT_PAGE_INDEX
        ? previous
        : {
            ...previous,
            pageIndex: DEFAULT_PAGE_INDEX,
          },
    );
  }

  return {
    // Starea utilizată de Material React Table.
    pagination,
    setPagination,

    // Parametrii utilizați de API.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,

    // Resetarea paginii după schimbarea filtrelor.
    resetPage,
  };
}
