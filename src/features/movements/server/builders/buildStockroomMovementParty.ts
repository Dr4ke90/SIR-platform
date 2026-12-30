import type { ResolvedStockroom } from "@/features/movements/types/resolvedParticipant.type";

import type { StockroomMovementParty } from "@/features/movements/types/movementParty.type";

// Construim participantul gestiune folosind informațiile
// identificate și validate anterior pe server.
export function buildStockroomMovementParty(
  stockroom: ResolvedStockroom,
): StockroomMovementParty {
  return {
    kind: "stockroom",

    // Referințele către entitățile existente.
    stockroomId: stockroom.id,
    managerId: stockroom.managerId,
    departmentId: stockroom.departmentId,
    locationId: stockroom.locationId,

    // Păstrăm informațiile gestiunii și gestionarului
    // existente la momentul emiterii procesului-verbal.
    snapshot: {
      stockroomName: stockroom.name,
      managerName: stockroom.manager.name,
      managerPosition: stockroom.manager.position ?? null,
      departmentName: stockroom.department.name,
      locationName: stockroom.location.name,
    },
  };
}
