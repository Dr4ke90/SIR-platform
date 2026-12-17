import { EquipmentType } from "@/features/equipment/types/equipment.type";

export const EQUIPMENT_INITIAL_STATE: Partial<EquipmentType> = {
  id: "",
  type: "",
  category: "",
  model: "",
  config: "",
  series: "",
  price: 0,
  requirementId: "",
  refInvoice: "",
};
