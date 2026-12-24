import type { MovementType } from "@/features/movements/types/movement.type";
import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";
import type { MovementReturnStatus } from "@/features/movements/types/movementItem.type";

// Câmpurile formularului pentru sursa și destinația mișcării.
export interface MovementPartyFormValues {
  employeeId: string;
  stockroomId: string;
  projectId: string;
  departmentId: string;
  locationId: string;
}

// Câmpurile individuale ale unui echipament selectat.
export interface MovementItemFormValues {
  // Identificatorul echipamentului.
  equipmentId: string;

  // Starea fizică a echipamentului.
  condition: string;

  // Modul de alocare selectat la predarea echipamentului.
  assignmentMode: AssignmentMode | "";

  // Proprietăți utilizate la retur.
  returnStatus: MovementReturnStatus | "";
  defectReason: string;

  // Observațiile individuale.
  notes: string;
}

// Structura formularului comun pentru toate tipurile de mișcări.
export interface MovementFormValues {
  // Tipul operațiunii selectate.
  type: MovementType | "";

  // Sursa și destinația echipamentelor.
  source: MovementPartyFormValues;
  destination: MovementPartyFormValues;

  // Echipamentele incluse în procesul-verbal.
  items: MovementItemFormValues[];

  // Observațiile generale ale documentului.
  notes: string;
}
