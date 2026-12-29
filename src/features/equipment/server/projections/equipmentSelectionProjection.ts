import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

// Proiecția minimală utilizată pentru verificarea
// eligibilității operațiunilor în masă.
export const equipmentSelectionProjection = {
  // Excludem identificatorul intern MongoDB.
  _id: 0,

  // Identificarea echipamentului și verificarea permisiunilor.
  id: 1,
  type: 1,
  category: 1,

  // Verificarea statusului și modului de alocare.
  stockStatus: 1,
  assignmentMode: 1,

  // Verificarea custodiei și gestiunii.
  custodianId: 1,
  stockroomId: 1,
} as const satisfies Record<keyof EquipmentSelectionItem, 1> & {
  _id: 0;
};
