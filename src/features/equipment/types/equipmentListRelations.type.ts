import type { StockroomPlacement } from "@/features/stockrooms/types/stockroom.type";

// Dicționarele utilizate pentru completarea relațiilor
// echipamentelor din pagina curentă.
export interface EquipmentListRelations {
  employees: ReadonlyMap<string, string>;
  projects: ReadonlyMap<string, string>;
  stockrooms: ReadonlyMap<string, StockroomPlacement>;
  departments: ReadonlyMap<string, string>;
  locations: ReadonlyMap<string, string>;
}
