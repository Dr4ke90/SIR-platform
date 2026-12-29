"use client";

import { useMemo, useState } from "react";

import { useTableSelection } from "@/shared/hooks/useTableSelection";

import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

import type {
  EquipmentSelectionCriteria,
  EquipmentSelectionItem,
} from "@/features/equipment/types/equipmentSelection.type";

import { syncEquipmentSelection } from "@/features/equipment/utils/syncEquipmentSelection";

// Păstrăm referințe stabile pentru selecția globală.
const EMPTY_ROWS: readonly EquipmentListItem[] = [];

const EMPTY_SELECTION: readonly EquipmentSelectionItem[] = [];

// ============================================================
// GESTIONAREA SELECȚIEI ECHIPAMENTELOR
// ============================================================

export function useEquipmentSelection(rows: readonly EquipmentListItem[]) {
  // Extragem identificatorii echipamentelor din pagina curentă.
  const pageIds = useMemo(() => rows.map((row) => row.id), [rows]);

  // Specializăm mecanismul generic pentru filtrele inventarului.
  const tableSelection = useTableSelection<EquipmentSelectionCriteria>(pageIds);

  const { selection, isAllMatching, selectedIds, excludedIds, selectedCount } =
    tableSelection;

  // ============================================================
  // SINCRONIZAREA SELECȚIEI EXPLICITE
  // ============================================================

  // În modul global evităm memorarea echipamentelor individuale.
  const selectionRows = isAllMatching ? EMPTY_ROWS : rows;

  // Memorăm informațiile minimale ale echipamentelor selectate.
  const [snapshot, setSnapshot] = useState(() => ({
    rows: selectionRows,
    selectedIds,
    equipment: new Map<string, EquipmentSelectionItem>(),
  }));

  // Sincronizăm informațiile când se modifică selecția explicită
  // sau când sunt primite date noi pentru pagina curentă.
  if (snapshot.rows !== selectionRows || snapshot.selectedIds !== selectedIds) {
    setSnapshot({
      rows: selectionRows,
      selectedIds,

      // Eliberăm datele individuale la activarea selecției globale.
      equipment: isAllMatching
        ? new Map<string, EquipmentSelectionItem>()
        : syncEquipmentSelection(
            snapshot.equipment,
            selectedIds,
            selectionRows,
          ),
    });
  }

  // ============================================================
  // ECHIPAMENTELE SELECTATE
  // ============================================================

  // Construim lista echipamentelor disponibile pentru
  // verificarea locală a operațiunilor în masă.
  const selectedEquipment = useMemo(() => {
    if (isAllMatching) {
      return EMPTY_SELECTION;
    }

    return Array.from(snapshot.equipment.values());
  }, [isAllMatching, snapshot.equipment]);

  // Selecția explicită este completă atunci când avem informațiile
  // necesare pentru fiecare echipament selectat.
  // Selecția globală necesită verificarea separată pe server.
  const isSelectionComplete =
    !isAllMatching && selectedCount === selectedEquipment.length;

  // ============================================================
  // STAREA PAGINII CURENTE
  // ============================================================

  // Verificăm dacă toate echipamentele paginii sunt selectate.
  const isPageSelected =
    pageIds.length > 0 &&
    pageIds.every((id) => tableSelection.rowSelection[id] === true);

  // ============================================================
  // VALORILE EXPUSE INVENTARULUI
  // ============================================================

  return {
    selection,
    isAllMatching,
    isPageSelected,

    selectedIds,
    excludedIds,
    selectedCount,
    selectedEquipment,
    isSelectionComplete,

    rowSelection: tableSelection.rowSelection,
    onRowSelectionChange: tableSelection.onRowSelectionChange,

    selectAllMatching: tableSelection.selectAllMatching,
    clearSelection: tableSelection.clearSelection,
    deselectRows: tableSelection.deselectRows,
  };
}
