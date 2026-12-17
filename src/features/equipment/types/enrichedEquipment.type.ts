import { EquipmentType } from "@/features/equipment/types/equipment.type";

export interface EnrichedEquipmentType extends EquipmentType {
  custodianName: string;
  creatorName: string;
  projectName: string;
  refInvoiceOptions: string[];
}
