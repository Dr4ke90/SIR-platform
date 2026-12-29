"use client";

import { useCallback, useMemo, useState } from "react";

import type { MRT_RowSelectionState } from "material-react-table";

import type {
  TableSelection,
  TableSelectionId,
} from "@/shared/types/tableSelection.type";

import {
  createTableSelection,
  createAllMatchingSelection,
  selectTableRows,
  deselectTableRows,
  getTableSelectionCount,
  getPageRowSelection,
} from "@/shared/utils/tableSelection";

// Păstrăm o referință stabilă pentru listele goale.
// Evităm resincronizările inutile ale componentelor consumatoare.
const EMPTY_IDS: readonly TableSelectionId[] = [];

// ============================================================
// GESTIONAREA SELECȚIILOR TABELULUI
// ============================================================

export function useTableSelection<TFilters = unknown>(
  pageIds: readonly TableSelectionId[],
) {
  // Inițializăm tabelul cu o selecție explicită goală.
  const [selection, setSelection] =
    useState<TableSelection<TFilters>>(createTableSelection);

  // Determinăm modul curent de selecție.
  const isAllMatching = selection.mode === "allMatching";

  // Expunem identificatorii selectați explicit.
  const selectedIds =
    selection.mode === "explicit" ? selection.selectedIds : EMPTY_IDS;

  // Expunem identificatorii excluși din selecția globală.
  const excludedIds =
    selection.mode === "allMatching" ? selection.excludedIds : EMPTY_IDS;

  // Determinăm numărul total de înregistrări selectate.
  const selectedCount = getTableSelectionCount(selection);

  // Construim starea utilizată de MRT pentru pagina curentă.
  const rowSelection = useMemo(
    () => getPageRowSelection(selection, pageIds),
    [selection, pageIds],
  );

  // ============================================================
  // SELECTAREA ȘI DESELECTAREA ÎNREGISTRĂRILOR
  // ============================================================

  // Selectăm înregistrările sau eliminăm excluderile existente.
  const selectRows = useCallback((ids: readonly TableSelectionId[]) => {
    setSelection((previous) => selectTableRows(previous, ids));
  }, []);

  // Deselectăm înregistrările sau le adăugăm în lista excluderilor.
  const deselectRows = useCallback((ids: readonly TableSelectionId[]) => {
    setSelection((previous) => deselectTableRows(previous, ids));
  }, []);

  // Selectăm exclusiv înregistrările paginii curente.
  const selectPage = useCallback(() => {
    selectRows(pageIds);
  }, [pageIds, selectRows]);

  // Deselectăm exclusiv înregistrările paginii curente.
  const deselectPage = useCallback(() => {
    deselectRows(pageIds);
  }, [pageIds, deselectRows]);

  // ============================================================
  // SELECȚIA GLOBALĂ
  // ============================================================

  // Selectăm toate rezultatele corespunzătoare criteriilor active,
  // fără încărcarea identificatorilor din celelalte pagini.
  const selectAllMatching = useCallback((filters: TFilters, total: number) => {
    setSelection(createAllMatchingSelection(filters, total));
  }, []);

  // Resetăm întreaga selecție și revenim la modul explicit.
  const clearSelection = useCallback(() => {
    setSelection(createTableSelection());
  }, []);

  // ============================================================
  // SINCRONIZAREA CU MATERIAL REACT TABLE
  // ============================================================

  const onRowSelectionChange = useCallback(
    (
      updater:
        | MRT_RowSelectionState
        | ((previous: MRT_RowSelectionState) => MRT_RowSelectionState),
    ) => {
      setSelection((previous) => {
        // Determinăm selecția existentă pe pagina curentă.
        const currentPageSelection = getPageRowSelection(previous, pageIds);

        // Calculăm noua selecție transmisă de MRT.
        const nextPageSelection =
          typeof updater === "function"
            ? updater(currentPageSelection)
            : updater;

        // Identificăm exclusiv diferențele dintre cele două stări.
        const addedIds: TableSelectionId[] = [];
        const removedIds: TableSelectionId[] = [];

        for (const id of pageIds) {
          const wasSelected = currentPageSelection[id] === true;

          const isSelected = nextPageSelection[id] === true;

          if (isSelected && !wasSelected) {
            addedIds.push(id);
          }

          if (!isSelected && wasSelected) {
            removedIds.push(id);
          }
        }

        // Evităm actualizarea stării dacă selecția este identică.
        if (addedIds.length === 0 && removedIds.length === 0) {
          return previous;
        }

        // Aplicăm deselectările păstrând celelalte pagini.
        let next = previous;

        if (removedIds.length > 0) {
          next = deselectTableRows(next, removedIds);
        }

        // Aplicăm selecțiile noi sau anulăm excluderile.
        if (addedIds.length > 0) {
          next = selectTableRows(next, addedIds);
        }

        return next;
      });
    },
    [pageIds],
  );

  // ============================================================
  // VALORILE EXPUSE COMPONENTELOR CONSUMATOARE
  // ============================================================

  return {
    selection,
    isAllMatching,
    selectedIds,
    excludedIds,
    selectedCount,
    rowSelection,
    onRowSelectionChange,
    selectRows,
    deselectRows,
    selectPage,
    deselectPage,
    selectAllMatching,
    clearSelection,
  };
}
