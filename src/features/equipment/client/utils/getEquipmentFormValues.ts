import type { EquipmentType } from "@/features/equipment/types/equipment.type";

import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";

// Transformăm datele echipamentului în valorile formularului de editare.
export function getEquipmentFormValues(
  equipment: EquipmentType,
): EquipmentEditForm {
  return {
    type: equipment.type ?? "",
    model: equipment.model ?? "",
    series: equipment.series ?? "",
    config: equipment.config ?? "",
    price: equipment.price ?? 0,

    // Compatibilitate cu documentele vechi în care notes era array.
    notes: typeof equipment.notes === "string" ? equipment.notes : "",
  };
}
