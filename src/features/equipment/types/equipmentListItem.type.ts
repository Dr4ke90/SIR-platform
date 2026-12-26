import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

import type { StockStatus } from "@/features/equipment/types/equipmentAssignment.type";

// Statusurile care pot fi restaurate după recuperarea
// unui echipament declarat pierdut.
type RecoverableStockStatus = Extract<
  StockStatus,
  "Disponibil" | "Atribuit" | "Defect" | "De casat"
>;

// Reprezentarea minimală a unui echipament în lista inventarului.
// Păstrăm exclusiv proprietățile necesare afișării, filtrării,
// editării și operațiunilor disponibile în tabel.
export type EquipmentListItem = Pick<
  EnrichedEquipmentType,
  // Identificarea echipamentului.
  | "id"
  | "type"
  | "category"
  | "model"
  | "series"

  // Statusul operațional și modul de alocare.
  | "stockStatus"
  | "assignmentMode"

  // Responsabilul echipamentului.
  | "custodianId"
  | "custodianName"

  // Proiectul asociat.
  | "projectId"
  | "projectName"

  // Gestiunea curentă și gestiunea de origine.
  | "stockroomId"
  | "stockroomName"
  | "originRoomId"

  // Departamentul proprietar al echipamentului.
  | "ownerDepartmentId"
  | "ownerDepartmentName"

  // Amplasarea echipamentului.
  | "departmentName"
  | "locationName"
> & {
  // Proprietate calculată pe server, utilizată exclusiv
  // pentru recuperarea echipamentelor declarate pierdute.
  statusBeforeLoss?: RecoverableStockStatus | null;
};
