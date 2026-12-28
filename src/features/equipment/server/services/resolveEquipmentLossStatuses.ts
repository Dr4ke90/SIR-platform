import { getEquipmentLossHistory } from "@/features/equipment/server/repositories/equipmentRepo";

import { getStatusBeforeLoss } from "@/features/equipment/utils/getStatusBeforeLoss";

import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";

import type { RecoverableStockStatus } from "@/features/equipment/types/equipmentAssignment.type";

/**
 * Determină statusurile recuperabile exclusiv pentru
 * echipamentele pierdute din pagina autorizată a inventarului.
 */
export async function resolveEquipmentLossStatuses(
  equipment: readonly EquipmentListRecord[],
): Promise<ReadonlyMap<string, RecoverableStockStatus | null>> {
  // Colectăm identificatorii unici ai echipamentelor pierdute.
  const lostIds = new Set<string>();

  for (const item of equipment) {
    if (item.stockStatus === "Pierdut") {
      lostIds.add(item.id);
    }
  }

  // Evităm complet accesarea repository-ului dacă pagina
  // nu conține echipamente pierdute.
  if (lostIds.size === 0) {
    return new Map();
  }

  // Încărcăm istoricul minimal printr-o singură interogare.
  const records = await getEquipmentLossHistory(Array.from(lostIds));

  // Construim dicționarul statusurilor recuperabile.
  const statuses = new Map<string, RecoverableStockStatus | null>();

  for (const record of records) {
    // Reutilizăm regulile existente de recuperare.
    const previousStatus = getStatusBeforeLoss(record);

    statuses.set(record.id, previousStatus);
  }

  return statuses;
}
