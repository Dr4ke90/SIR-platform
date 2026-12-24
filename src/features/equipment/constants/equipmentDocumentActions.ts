import type { EquipmentDocumentAction } from "@/features/equipment/types/equipmentAction.type";

import type { StockStatus } from "@/features/equipment/types/equipmentAssignment.type";

// Denumirile operațiunilor care necesită proces-verbal.
export const EQUIPMENT_DOCUMENT_ACTION_LABELS: Record<
  EquipmentDocumentAction,
  string
> = {
  handover: "Predare",
  return: "Retur",
  employeeTransfer: "Transfer între angajați",
  stockroomTransfer: "Transfer între gestiuni",
  locationTransfer: "Transfer între locații",
  projectTransfer: "Transfer între proiecte",
  responsibilityTransfer: "Schimbare responsabil",
  sendToService: "Trimitere în service",
  returnFromService: "Retur din service",
  disposal: "Casare",
};

// Operațiunile posibile în funcție de statusul echipamentului.
// Eligibilitatea finală depinde și de custodie,
// modul de alocare și permisiunile utilizatorului.
export const EQUIPMENT_DOCUMENT_ACTIONS: Record<
  StockStatus,
  readonly EquipmentDocumentAction[]
> = {
  Disponibil: ["handover", "stockroomTransfer"],

  Atribuit: [
    "return",
    "employeeTransfer",
    "locationTransfer",
    "projectTransfer",
    "responsibilityTransfer",
  ],

  Defect: ["sendToService", "stockroomTransfer"],

  "În service": ["returnFromService"],

  "De casat": ["disposal", "stockroomTransfer"],

  // Echipamentele pierdute nu pot participa la procese-verbale
  // până la recuperarea acestora.
  Pierdut: [],

  Casat: [],
};
