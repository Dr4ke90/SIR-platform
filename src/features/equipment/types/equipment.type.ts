import type {
  Assignment,
  StockHistoryEntry,
  StockHistoryItem,
} from "@/features/equipment/types/equipmentAssignment.type";

// Echipamentul utilizează implicit istoricul public.
export interface EquipmentType<
  THistory extends StockHistoryItem = StockHistoryItem,
> extends Assignment<THistory> {
  _id?: string;

  id: string;
  type: string;
  category: string;

  imei?: string;
  simSn?: string;
  simNo?: string;
  model: string;
  config: string;
  series: string;

  price: number | null;
  status: string;

  entryId?: string;
  requirementId?: string;
  refInvoice?: string;

  createdBy?: string | null;
  createdAt: Date | null;

  updatedBy?: string | null;
  updatedAt: Date | null;

  pvRef: string[];

  custodianId?: string;
  projectId?: string;
  department?: string;

  notes: string;
  logs: Record<string, unknown>[];
}

// Reprezentarea internă a echipamentului,
// utilizată înainte de serializarea răspunsului API.
export type StoredEquipment = EquipmentType<StockHistoryEntry>;
