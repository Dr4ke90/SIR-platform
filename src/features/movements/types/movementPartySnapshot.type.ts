// Informațiile organizaționale la momentul emiterii documentului.
interface MovementContextSnapshot {
  projectName?: string | null;
  departmentName?: string | null;
  locationName?: string | null;
}

// Informațiile istorice ale angajatului.
export interface EmployeeMovementSnapshot extends MovementContextSnapshot {
  employeeName: string;
  employeePosition?: string | null;
}

// Informațiile istorice ale gestiunii și gestionarului.
export interface StockroomMovementSnapshot extends MovementContextSnapshot {
  stockroomName: string;
  managerName: string;
  managerPosition?: string | null;
}

// Informațiile istorice ale unui participant la mișcare.
export type MovementPartySnapshot =
  | EmployeeMovementSnapshot
  | StockroomMovementSnapshot;
