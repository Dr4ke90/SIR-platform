import type { EQUIPMENT_TRACKED_FIELDS } from "@/features/equipment/constants/equipmentTrackedFields";

// Proprietățile monitorizate în prezent.
type EquipmentTrackedField = (typeof EQUIPMENT_TRACKED_FIELDS)[number];

// Proprietățile eliminate din model, păstrate exclusiv
// pentru afișarea modificărilor istorice.
type LegacyEquipmentField = "originRoomId";

// Proprietățile disponibile pentru afișarea istoricului.
type EquipmentLogField = EquipmentTrackedField | LegacyEquipmentField;

export const EQUIPMENT_FIELD_LABELS: Record<EquipmentLogField, string> = {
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
