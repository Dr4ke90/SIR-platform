import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";

import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

import { buildEquipmentSelectionItem } from "@/features/equipment/utils/buildEquipmentSelectionItem";

// Sincronizăm echipamentele selectate între paginile inventarului.
// Păstrăm datele minimale ale selecțiilor anterioare și actualizăm
// informațiile echipamentelor disponibile în pagina curentă.
export function syncEquipmentSelection(
  previous: ReadonlyMap<string, EquipmentSelectionItem>,
  selectedIds: readonly string[],
  pageRows: readonly EquipmentListItem[],
): Map<string, EquipmentSelectionItem> {
  // Dacă selecția a fost resetată, eliminăm toate datele memorate.
  if (selectedIds.length === 0) {
    return new Map();
  }

  // Construim indexul identificatorilor selectați.
  const selectedSet = new Set(selectedIds);

  // Construim noua selecție fără modificarea stării anterioare.
  const next = new Map<string, EquipmentSelectionItem>();

  // Păstrăm echipamentele selectate anterior,
  // inclusiv cele aflate pe alte pagini.
  for (const [id, equipment] of previous) {
    if (selectedSet.has(id)) {
      next.set(id, equipment);
    }
  }

  // Adăugăm echipamentele nou selectate și actualizăm
  // datele celor deja memorate din pagina curentă.
  for (const row of pageRows) {
    if (selectedSet.has(row.id)) {
      next.set(row.id, buildEquipmentSelectionItem(row));
    }
  }

  return next;
}
