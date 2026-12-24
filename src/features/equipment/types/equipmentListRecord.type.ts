import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { equipmentListProjection } from "@/features/equipment/server/projections/equipmentListProjection";

// Preluăm structura proiecției MongoDB utilizate pentru inventar.
type EquipmentListProjection = typeof equipmentListProjection;

// Extragem exclusiv proprietățile incluse în proiecție.
// Proprietățile excluse explicit cu valoarea 0 sunt ignorate.
type EquipmentListFields = {
  [K in keyof EquipmentListProjection]: EquipmentListProjection[K] extends 1
    ? K
    : never;
}[keyof EquipmentListProjection];

// Reprezentarea minimală a echipamentului citit din MongoDB,
// înainte de completarea informațiilor asociate în serviciu.
export type EquipmentListRecord = Pick<StoredEquipment, EquipmentListFields>;
