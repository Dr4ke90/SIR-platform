import type {
  EmployeeMovementSnapshot,
  StockroomMovementSnapshot,
} from "@/features/movements/types/movementPartySnapshot.type";

// Informațiile organizaționale asociate unei mișcări.
interface MovementContext {
  projectId?: string | null;
  departmentId?: string | null;
  locationId?: string | null;
}

// Participantul care reprezintă un angajat.
export interface EmployeeMovementParty extends MovementContext {
  kind: "employee";
  employeeId: string;

  // Informațiile angajatului la momentul emiterii documentului.
  snapshot: EmployeeMovementSnapshot;
}

// Participantul care reprezintă o gestiune.
export interface StockroomMovementParty extends MovementContext {
  kind: "stockroom";
  stockroomId: string;
  managerId: string;

  // Informațiile gestiunii la momentul emiterii documentului.
  snapshot: StockroomMovementSnapshot;
}

// Sursa sau destinația unei mișcări de inventar.
export type MovementParty = EmployeeMovementParty | StockroomMovementParty;
