import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

// Valorile formularului pentru stabilirea modului de alocare.
// Permitem inițial o selecție necompletată.
export interface SetAssignmentModeFormValues {
  assignmentMode: AssignmentMode | "";
  reason: string;
}

// Datele validate transmise către API.
export interface SetAssignmentModePayload {
  equipmentIds: string[];
  assignmentMode: AssignmentMode;
  reason: string;
}

// Rezultatul operațiunii returnat de server.
export interface SetAssignmentModeResponse {
  success: boolean;
  updatedCount: number;
}
