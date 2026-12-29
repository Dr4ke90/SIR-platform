"use client";

import { useMemo, useState } from "react";

import { useTableSelection } from "@/shared/hooks/useTableSelection";

import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

import { syncEquipmentSelection } from "@/features/equipment/utils/syncEquipmentSelection";

// Gestionăm selecția echipamentelor între paginile inventarului.
export function useEquipmentSelection(rows: readonly EquipmentListItem[]) {
  // Extragem identificatorii echipamentelor din pagina curentă.
  const pageIds = useMemo(() => rows.map((row) => row.id), [rows]);

  // Reutilizăm mecanismul generic de selecție.
  const tableSelection = useTableSelection(pageIds);

  const { selectedIds, selectedCount } = tableSelection;

  // Memorăm datele minimale împreună cu referințele
  // utilizate la ultima sincronizare.
  const [snapshot, setSnapshot] = useState(() => ({
    rows,
    selectedIds,
    equipment: new Map<string, EquipmentSelectionItem>(),
  }));

  // Sincronizăm selecția când se schimbă pagina,
  // datele echipamentelor sau identificatorii selectați.
  if (snapshot.rows !== rows || snapshot.selectedIds !== selectedIds) {
    setSnapshot({
      rows,
      selectedIds,
      equipment: syncEquipmentSelection(snapshot.equipment, selectedIds, rows),
    });
  }

  // Construim lista utilizată pentru verificarea
  // permisiunilor și eligibilității operațiunilor.
  const selectedEquipment = useMemo(
    () => Array.from(snapshot.equipment.values()),
    [snapshot.equipment],
  );

  // Verificăm dacă avem informațiile necesare
  // pentru fiecare echipament selectat.
  const isSelectionComplete = selectedCount === selectedEquipment.length;

  // Expunem exclusiv funcționalitățile utilizate de inventar.
  // Selecția individuală și multiplă este gestionată prin MRT.
  return {
    rowSelection: tableSelection.rowSelection,
    onRowSelectionChange: tableSelection.onRowSelectionChange,
    selectedCount,
    selectedIds,
    selectedEquipment,
    isSelectionComplete,
    clearSelection: tableSelection.clearSelection,
    deselectRows: tableSelection.deselectRows,
  };
}
