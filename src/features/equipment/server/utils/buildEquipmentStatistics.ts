import type {
  EquipmentStatistics,
  EquipmentStatisticsRecord,
  EquipmentStatusCounts,
} from "@/features/equipment/types/equipmentStatistics.type";

import type { EquipmentGroupValue } from "@/features/equipment/constants/equipmentFilters";

// Construim un set independent de contoare pentru fiecare grup.
function createStatusCounts(): EquipmentStatusCounts {
  return {
    Disponibil: 0,
    Atribuit: 0,
    Defect: 0,
    "În service": 0,
    "De casat": 0,
    Pierdut: 0,
    Casat: 0,
    Neclasificat: 0,
  };
}

/**
 * Transformă rezultatele agregării MongoDB în statisticile
 * necesare navbar-ului și filtrelor rapide.
 */
export function buildEquipmentStatistics(
  records: readonly EquipmentStatisticsRecord[],
  availableGroups: readonly EquipmentGroupValue[],
): EquipmentStatistics {
  // Inițializăm statisticile generale.
  const statistics: EquipmentStatistics = {
    total: 0,
    statuses: createStatusCounts(),
    groups: {},
  };

  // Inițializăm inclusiv categoriile autorizate fără rezultate.
  for (const group of availableGroups) {
    statistics.groups[group] = {
      total: 0,
      statuses: createStatusCounts(),
    };
  }

  // Parcurgem o singură dată rezultatele agregării.
  for (const record of records) {
    const { group, status, count } = record;

    // Ignorăm valorile numerice invalide.
    if (!Number.isSafeInteger(count) || count <= 0) {
      continue;
    }

    // Verificăm existența statusului înainte de actualizare.
    if (!Object.hasOwn(statistics.statuses, status)) {
      continue;
    }

    // Ignorăm grupurile care nu sunt disponibile utilizatorului.
    if (group !== null && !Object.hasOwn(statistics.groups, group)) {
      continue;
    }

    // Actualizăm totalurile generale.
    statistics.total += count;
    statistics.statuses[status] += count;

    // Articolele fără grup recunoscut contribuie
    // exclusiv la statisticile generale.
    if (group === null) {
      continue;
    }

    const groupStatistics = statistics.groups[group];

    if (!groupStatistics) {
      continue;
    }

    // Actualizăm statisticile categoriei curente.
    groupStatistics.total += count;
    groupStatistics.statuses[status] += count;
  }

  return statistics;
}
