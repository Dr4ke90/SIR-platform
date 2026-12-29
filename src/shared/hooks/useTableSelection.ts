"use client";

import { useCallback, useMemo, useState } from "react";

import type { MRT_RowSelectionState } from "material-react-table";

import type {
  ExplicitTableSelection,
  TableSelectionId,
} from "@/shared/types/tableSelection.type";

import {
  createTableSelection,
  selectTableRows,
  deselectTableRows,
  getTableSelectionCount,
  getPageRowSelection,
} from "@/shared/utils/tableSelection";

// Gestionăm selecțiile independente de paginarea tabelului.
export function useTableSelection(pageIds: readonly TableSelectionId[]) {
  // Memorăm selecțiile globale, inclusiv cele de pe alte pagini.
  const [selection, setSelection] =
    useState<ExplicitTableSelection>(createTableSelection);

  // Construim starea utilizată de MRT pentru pagina curentă.
  const rowSelection = useMemo(
    () => getPageRowSelection(selection, pageIds),
    [selection, pageIds],
  );

  // Determinăm numărul total de înregistrări selectate.
  const selectedCount = getTableSelectionCount(selection);

  // Selectăm una sau mai multe înregistrări.
  const selectRows = useCallback((ids: readonly TableSelectionId[]) => {
    setSelection((previous) => selectTableRows(previous, ids));
  }, []);

  // Deselectăm una sau mai multe înregistrări.
  const deselectRows = useCallback((ids: readonly TableSelectionId[]) => {
    setSelection((previous) => deselectTableRows(previous, ids));
  }, []);

  // Selectăm toate înregistrările paginii curente.
  const selectPage = useCallback(() => {
    selectRows(pageIds);
  }, [pageIds, selectRows]);

  // Deselectăm exclusiv înregistrările paginii curente.
  const deselectPage = useCallback(() => {
    deselectRows(pageIds);
  }, [pageIds, deselectRows]);

  // Eliminăm toate selecțiile, indiferent de pagină.
  const clearSelection = useCallback(() => {
    setSelection(createTableSelection());
  }, []);

  // Sincronizăm modificările primite de la Material React Table
  // cu selecția globală a utilizatorului.
  const onRowSelectionChange = useCallback(
    (
      updater:
        | MRT_RowSelectionState
        | ((previous: MRT_RowSelectionState) => MRT_RowSelectionState),
    ) => {
      setSelection((previous) => {
        // Determinăm selecția curentă a paginii.
        const currentPageSelection = getPageRowSelection(previous, pageIds);

        // MRT poate furniza direct starea sau o funcție de actualizare.
        const nextPageSelection =
          typeof updater === "function"
            ? updater(currentPageSelection)
            : updater;

        // Identificăm înregistrările selectate pe pagina curentă.
        const selectedPageIds = pageIds.filter(
          (id) => nextPageSelection[id] === true,
        );

        // Eliminăm selecția anterioară a paginii curente,
        // păstrând selecțiile efectuate pe celelalte pagini.
        const remainingSelection = deselectTableRows(previous, pageIds);

        // Aplicăm noua selecție a paginii curente.
        return selectTableRows(remainingSelection, selectedPageIds);
      });
    },
    [pageIds],
  );

  return {
    selection,
    selectedIds: selection.selectedIds,
    selectedCount,
    rowSelection,
    onRowSelectionChange,
    selectRows,
    deselectRows,
    selectPage,
    deselectPage,
    clearSelection,
  };
}
