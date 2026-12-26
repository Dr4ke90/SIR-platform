import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Proprietățile echipamentelor monitorizate în istoricul modificărilor.
export const EQUIPMENT_TRACKED_FIELDS = [
  // Informații generale.
  "type",
  "category",
  "model",
  "series",
  "config",

  // Informații financiare și documente asociate.
  "price",
  "refInvoice",

  // Proprietăți specifice telefoanelor și tabletelor.
  "imei",
  "simNo",
  "simSn",

  // Starea fizică și statusul operațional.
  "status",
  "stockStatus",

  // Apartenența patrimonială a echipamentului.
  "ownerDepartmentId",

  // Custodie și alocare.
  "custodianId",
  "projectId",
  "departmentId",
  "locationId",
  "assignmentMode",

  // Gestiunea curentă și gestiunea de origine.
  "stockroomId",
  "originRoomId",

  // Observațiile echipamentului.
  "notes",
] as const satisfies readonly (keyof EquipmentType)[];
