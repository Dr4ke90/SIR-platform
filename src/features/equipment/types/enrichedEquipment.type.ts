import type { EquipmentType } from "@/features/equipment/types/equipment.type";
import type {
  StockHistoryEntry,
  StockHistoryItem,
} from "@/features/equipment/types/equipmentAssignment.type";

// Echipamentul completat cu informațiile entităților asociate.
// Echipamentul completat cu informațiile entităților asociate.
export interface EnrichedEquipmentType<
  THistory extends StockHistoryItem = StockHistoryItem,
> extends EquipmentType<THistory> {
  // Informații despre alocare.
  custodianName: string;
  projectName: string;

  // Informații despre utilizatorul care a creat articolul.
  creatorName: string;

  // Informații suplimentare despre achiziție.
  purchaseDate?: Date | string | null;
  vendorName?: string | null;

  // Referințele disponibile pentru selectarea achiziției.
  refInvoiceOptions: string[];
}

// Reprezentarea internă înainte de filtrarea proprietăților.
export type EnrichedStoredEquipment = EnrichedEquipmentType<StockHistoryEntry>;
