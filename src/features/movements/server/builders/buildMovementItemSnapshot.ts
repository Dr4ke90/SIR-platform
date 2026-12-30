import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { MovementItemSnapshot } from "@/features/movements/types/movementItem.type";

// Construim snapshot-ul echipamentului folosind exclusiv
// informațiile existente în inventar înaintea operațiunii.
export function buildMovementItemSnapshot(
  equipment: CustodyEquipment,
): MovementItemSnapshot {
  return {
    // Informațiile tehnice ale echipamentului.
    type: equipment.type,
    category: equipment.category,
    model: equipment.model,
    series: equipment.series ?? "",
    config: equipment.config ?? "",

    // Păstrăm modul de alocare anterior operațiunii.
    assignmentMode: equipment.assignmentMode ?? null,

    // Includem proprietățile specifice dispozitivelor mobile
    // doar atunci când acestea sunt disponibile.
    ...(equipment.imei && {
      imei: equipment.imei,
    }),

    ...(equipment.simNo && {
      simNo: equipment.simNo,
    }),

    ...(equipment.simSn && {
      simSn: equipment.simSn,
    }),
  };
}
