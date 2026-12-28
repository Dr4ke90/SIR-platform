import type { Access } from "@/features/permissions/policy";

import type { EquipmentStatistics } from "@/features/equipment/types/equipmentStatistics.type";

import { equipmentFilters } from "@/features/equipment/constants/equipmentFilters";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { buildEquipmentPermissionFilter } from "@/features/equipment/server/filters/buildEquipmentPermissionFilter";

import { getEquipmentStatistics } from "@/features/equipment/server/repositories/equipmentRepo";
import { buildEquipmentStatistics } from "../utils/buildEquipmentStatistics";

/**
 * Calculează statisticile inventarului vizibil utilizatorului.
 * Statisticile sunt independente de pagina și sortarea tabelului.
 */
export async function readEquipmentStatistics(
  user: Access,
): Promise<EquipmentStatistics> {
  // Identificăm grupurile vizibile utilizatorului.
  const { available } = equipmentFilters(user, null);

  // Blocăm accesul înaintea interogării bazei de date.
  if (available.length === 0) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a vizualiza inventarul.",
      403,
    );
  }

  // Aplicăm aceleași permisiuni utilizate de lista inventarului.
  const filter = buildEquipmentPermissionFilter(user);

  // Calculăm distribuția echipamentelor autorizate.
  const records = await getEquipmentStatistics(filter);

  // Extragem identificatorii grupurilor disponibile.
  const availableGroups = available.map((group) => group.value);

  // Construim rezultatul final pentru interfață.
  return buildEquipmentStatistics(records, availableGroups);
}
