import type { EquipmentStatusFilter } from "@/features/equipment/types/equipmentQuery.type";

import type { EquipmentGroupValue } from "@/features/equipment/constants/equipmentFilters";

// ============================================================
// REZULTATUL AGREGĂRII MONGODB
// ============================================================

// O combinație unică dintre categoria echipamentului
// și statusul operațional.
export interface EquipmentStatisticsRecord {
  group: EquipmentGroupValue | null;
  status: EquipmentStatusFilter;
  count: number;
}

// ============================================================
// STATISTICILE INVENTARULUI
// ============================================================

// Contoarele pentru fiecare status operațional.
export type EquipmentStatusCounts = Record<EquipmentStatusFilter, number>;

// Statisticile unei categorii individuale.
export interface EquipmentGroupStatistics {
  total: number;
  statuses: EquipmentStatusCounts;
}

// Statisticile generale ale inventarului autorizat.
export interface EquipmentStatistics {
  // Numărul total de echipamente vizibile.
  total: number;

  // Distribuția generală după status.
  statuses: EquipmentStatusCounts;

  // Distribuția după categorie și status.
  groups: Partial<Record<EquipmentGroupValue, EquipmentGroupStatistics>>;
}
