import "server-only";

import { can, type Access } from "@/features/permissions/policy";

import { getEntryByEquipmentId } from "@/features/entries/server/repositories/entriesRepo";
import { getUserNamesByIds } from "@/features/users/server/repositories/usersRepo";

import { resolveEquipmentListRelations } from "@/features/equipment/server/services/resolveEquipmentListRelations";
import { enrichEquipmentList } from "@/features/equipment/server/utils/enrichEquipmentList";
import { getStatusBeforeLoss } from "@/features/equipment/utils/getStatusBeforeLoss";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";
import type { EnrichedStoredEquipment } from "@/features/equipment/types/enrichedEquipment.type";

// Completăm informațiile unui singur echipament.
// Funcția se apelează după verificarea accesului la articol.
export async function enrichEquipmentDetails(
  user: Access,
  equipment: StoredEquipment,
): Promise<EnrichedStoredEquipment> {
  const canViewEntries = can(user, "entries", "view");

  // Încărcăm în paralel informațiile independente.
  const [relations, entry, creators] = await Promise.all([
    // Fișa individuală afișează locația gestiunii.
    resolveEquipmentListRelations(user, [equipment], {
      includeLocations: true,
    }),

    canViewEntries ? getEntryByEquipmentId(equipment.id) : null,

    equipment.createdBy ? getUserNamesByIds([equipment.createdBy]) : [],
  ]);

  // Determinăm statusul anterior pierderii folosind
  // istoricul deja disponibil în document.
  const lossStatuses = new Map([
    [equipment.id, getStatusBeforeLoss(equipment)],
  ]);

  // Reutilizăm regulile de completare din inventarul paginat.
  const [enriched] = enrichEquipmentList([equipment], relations, lossStatuses);

  // Identificăm gestiunea administrativă a echipamentului.
  const stockroom = relations.stockrooms.get(
    equipment.stockroomId?.trim() ?? "",
  );

  // Locația depozitului este determinată exclusiv din gestiune.
  const stockroomLocationName = relations.locations.get(
    stockroom?.locationId?.trim() ?? "",
  );

  // Păstrăm toate proprietățile articolului și completăm
  // informațiile relaționale necesare paginii individuale.
  return {
    ...equipment,
    ...enriched,
    locationName: stockroomLocationName ?? "—",

    // Autorul înregistrării.
    creatorName: creators[0]?.name ?? "—",

    // Informațiile achiziției.
    entryId: entry?.id ?? "—",
    requirementId: entry?.requirementId ?? "—",

    refInvoice: canViewEntries
      ? (entry?.sn ?? equipment.refInvoice ?? "—")
      : "—",

    purchaseDate: entry?.date ?? null,
    vendorName: entry?.vendor ?? null,
  };
}
