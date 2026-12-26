import type { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

// Extragem proprietățile monitorizate din lista existentă.
type EquipmentTrackedField = (typeof EQUIPMENT_TRACKED_FIELDS)[number];

// Denumirile proprietăților afișate în istoricul modificărilor.
export const EQUIPMENT_FIELD_LABELS: Record<EquipmentTrackedField, string> = {
  // Identificare.
  type: "Tip echipament",
  category: "Categorie",
  model: "Model",
  series: "Serie",
  config: "Configurație",

  // Informații financiare și documente.
  price: "Preț",
  refInvoice: "Referință achiziție",

  // Telefoane și tablete.
  imei: "IMEI",
  simNo: "Număr SIM",
  simSn: "Serie SIM",

  // Starea echipamentului.
  status: "Stare fizică",
  stockStatus: "Status",

  // Custodie și alocare.
  custodianId: "Responsabil",
  projectId: "Proiect",
  ownerDepartmentId: "Departament proprietar",
  departmentId: "Departament utilizator",
  locationId: "Locație",
  assignmentMode: "Mod de alocare",

  // Gestiune.
  stockroomId: "Gestiune",
  originRoomId: "Gestiune de origine",

  // Observații.
  notes: "Notițe",
};
