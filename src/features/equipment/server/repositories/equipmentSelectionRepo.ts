import type { QueryFilter } from "mongoose";

import EquipmentModel from "@/features/equipment/server/models/equipmentBaseSchema";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

import { equipmentSelectionProjection } from "@/features/equipment/server/projections/equipmentSelectionProjection";

// Determinăm limita maximă dintre operațiunile disponibile.
const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// REZOLVAREA SELECȚIEI GLOBALE
// ============================================================

// Citim echipamentele care respectă filtrele inventarului,
// permisiunile utilizatorului și excluderile individuale.
export async function getEquipmentSelection(
  filter: QueryFilter<StoredEquipment>,
  excludedIds: readonly string[],
): Promise<EquipmentSelectionItem[]> {
  // Combinăm filtrul existent cu excluderile fără să
  // suprascriem eventualele condiții aplicate asupra ID-ului.
  const selectionFilter: QueryFilter<StoredEquipment> =
    excludedIds.length > 0
      ? {
          $and: [
            filter,
            {
              id: {
                $nin: [...excludedIds],
              },
            },
          ],
        }
      : filter;

  // Solicităm un singur rezultat suplimentar pentru detectarea
  // depășirii limitei maxime a operațiunilor în masă.
  return EquipmentModel.find(selectionFilter, equipmentSelectionProjection)
    .collation({
      locale: "en",
      numericOrdering: true,
    })
    .limit(MAX_RESOLVED_ITEMS + 1)
    .lean<EquipmentSelectionItem[]>()
    .exec();
}

// ============================================================
// VERIFICAREA EXCLUDERILOR
// ============================================================

// Citim exclusiv identificatorii excluși care aparțin
// rezultatelor filtrate și autorizate.
export async function getMatchingExcludedEquipmentIds(
  filter: QueryFilter<StoredEquipment>,
  excludedIds: readonly string[],
): Promise<string[]> {
  // Evităm o interogare inutilă în lipsa excluderilor.
  if (excludedIds.length === 0) {
    return [];
  }

  // Construim explicit filtrul folosind tipul documentului persistent.
  const excludedFilter: QueryFilter<StoredEquipment> = {
    $and: [
      filter,
      {
        id: {
          $in: [...excludedIds],
        },
      },
    ],
  };

  // Solicităm exclusiv identificatorii de inventar.
  const records = await EquipmentModel.find(excludedFilter, {
    _id: 0,
    id: 1,
  })
    .collation({
      locale: "en",
      numericOrdering: true,
    })
    .limit(excludedIds.length + 1)
    .lean<{ id: string }[]>()
    .exec();

  return records.map((record) => record.id);
}
