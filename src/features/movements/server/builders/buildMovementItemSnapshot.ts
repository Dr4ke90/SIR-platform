import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";
import type { MovementItemSnapshot } from "@/features/movements/types/movementItem.type";

// Construim snapshotul echipamentului folosind informațiile
// existente în inventar înaintea efectuării operațiunii.
export function buildMovementItemSnapshot(
  equipment: CustodyEquipment,
  stockroomNames?: ReadonlyMap<string, string>,
): MovementItemSnapshot {
  // Identificăm gestiunea echipamentului.
  const stockroomId = equipment.stockroomId?.trim() || null;

  // Preluăm denumirea din gestiunile încărcate anterior pe server.
  const stockroomName = stockroomId
    ? (stockroomNames?.get(stockroomId) ?? null)
    : null;

  return {
    // Informațiile tehnice ale echipamentului.
    type: equipment.type,
    category: equipment.category,
    model: equipment.model,
    series: equipment.series ?? "",
    config: equipment.config ?? "",

    // Păstrăm gestiunea existentă la momentul operațiunii.
    stockroomId,
    stockroomName,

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
