// Operațiunile asupra echipamentelor care necesită
// întocmirea unui proces-verbal.
export type EquipmentDocumentAction =
  | "handover"
  | "return"
  | "employeeTransfer"
  | "stockroomTransfer"
  | "locationTransfer"
  | "projectTransfer"
  | "responsibilityTransfer"
  | "sendToService"
  | "returnFromService"
  | "disposal";
