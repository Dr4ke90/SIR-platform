import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

// Proiecția MongoDB utilizată pentru lista inventarului.
// Limităm proprietățile citite din baza de date la cele
// necesare tabelului și relațiilor dintre entități.
export const equipmentListProjection = {
  // Excludem identificatorul intern MongoDB.
  _id: 0,

  // Identificarea echipamentului.
  id: 1,
  type: 1,
  category: 1,
  model: 1,
  series: 1,

  // Statusul operațional și modul de alocare.
  stockStatus: 1,
  assignmentMode: 1,

  // Responsabilul și proiectul asociat.
  custodianId: 1,
  projectId: 1,

  // Gestiunea curentă și gestiunea de origine.
  stockroomId: 1,
  originRoomId: 1,

  // Departamentul proprietar al echipamentului.
  ownerDepartmentId: 1,

  // Departamentul și locația echipamentului.
  departmentId: 1,
  locationId: 1,
} as const satisfies Partial<Record<keyof StoredEquipment, 0 | 1>>;
