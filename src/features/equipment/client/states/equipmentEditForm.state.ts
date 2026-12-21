import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";

// Valorile inițiale ale formularului de editare a echipamentului.
export const EQUIPMENT_EDIT_FORM_INITIAL_STATE: EquipmentEditForm = {
  type: "",
  model: "",
  series: "",
  config: "",
  price: 0,
  notes: "",
};
