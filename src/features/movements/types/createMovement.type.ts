import type {
  MovementItem,
  HandoverMovementItem,
  MovementReturnStatus,
} from "@/features/movements/types/movementItem.type";

import type { MovementType } from "@/features/movements/types/movement.type";

// Datele unui echipament transmise la crearea documentului.
// Snapshot-ul este generat exclusiv pe server.
export type CreateMovementItem = Pick<
  MovementItem,
  "equipmentId" | "condition" | "notes"
>;

// Datele necesare predării unui echipament.
// Modul de alocare este obligatoriu pentru fiecare articol.
export type CreateHandoverMovementItem = CreateMovementItem &
  Pick<HandoverMovementItem, "assignmentMode">;

// Datele suplimentare necesare la returul unui echipament.
export type CreateReturnMovementItem = CreateMovementItem &
  (
    | {
        returnStatus: Extract<MovementReturnStatus, "Disponibil">;
        defectReason?: never;
      }
    | {
        returnStatus: Extract<MovementReturnStatus, "Defect">;
        defectReason: string;
      }
  );

// Identificarea unei gestiuni.
// Gestionarul, departamentul și locația sunt determinate pe server.
export interface CreateStockroomParty {
  stockroomId: string;
}

// Identificarea unui participant care nu necesită
// asocierea cu un proiect, precum persoana care
// efectuează predarea sau recepționează un retur.
export type CreateEmployeeParty = Pick<CreateEmployeeSource, "employeeId">;

// Identificarea angajatului care predă echipamentele.
export interface CreateEmployeeSource {
  employeeId: string;
  projectId: string;
}

export interface CreateEmployeeDestination {
  employeeId: string;
  projectId: string;
}

// Proprietățile comune cererilor de creare.
interface CreateMovementBase {
  notes?: string;
}

// Crearea unui proces-verbal de predare.
// Gestiunile sunt determinate exclusiv pe server,
// individual pentru fiecare echipament.
export interface CreateHandoverInput extends CreateMovementBase {
  type: "handover";

  // Persoana care efectuează predarea.
  source: CreateEmployeeParty;

  // Angajatul care primește echipamentele și proiectul asociat.
  destination: CreateEmployeeDestination;

  // Echipamentele selectate din gestiunile autorizate.
  items: CreateHandoverMovementItem[];
}

// Crearea unui retur.
export interface CreateReturnInput extends CreateMovementBase {
  type: "return";
  source: CreateEmployeeSource;
  destination: CreateStockroomParty;
  items: CreateReturnMovementItem[];
}

// Crearea unui transfer între angajați.
export interface CreateEmployeeTransferInput extends CreateMovementBase {
  type: "employeeTransfer";
  source: CreateEmployeeSource;
  destination: CreateEmployeeDestination;
  items: CreateMovementItem[];
}

// Crearea unui transfer între gestiuni.
export interface CreateStockroomTransferInput extends CreateMovementBase {
  type: "stockroomTransfer";
  source: CreateStockroomParty;
  destination: CreateStockroomParty;
  items: CreateMovementItem[];
}

// Crearea unui transfer între locații.
export interface CreateLocationTransferInput extends CreateMovementBase {
  type: "locationTransfer";

  source: CreateEmployeeSource & {
    locationId: string;
  };

  destination: {
    locationId: string;
  };

  items: CreateMovementItem[];
}

// Crearea unui transfer între proiecte.
export interface CreateProjectTransferInput extends CreateMovementBase {
  type: "projectTransfer";

  source: CreateEmployeeSource;

  destination: {
    projectId: string;
  };

  items: CreateMovementItem[];
}

// Schimbarea responsabilului echipamentelor cu alocare fixă.
// Proiectul, departamentul și locația sunt păstrate.
// Clientul transmite exclusiv identificatorul noului responsabil
// în cadrul destinației.
export interface CreateResponsibilityTransferInput extends CreateMovementBase {
  type: "responsibilityTransfer";

  source: CreateEmployeeSource;

  destination: {
    employeeId: string;
  };

  items: CreateMovementItem[];
}

// Contractul comun pentru crearea proceselor-verbale.
export type CreateMovementInput =
  | CreateHandoverInput
  | CreateReturnInput
  | CreateEmployeeTransferInput
  | CreateStockroomTransferInput
  | CreateLocationTransferInput
  | CreateProjectTransferInput
  | CreateResponsibilityTransferInput;

// Răspunsul primit după salvarea cu succes
// a unui proces-verbal de mișcare.
export interface CreateMovementResponse {
  id: string;
  type: MovementType;
  date: string;
  operationId: string;
  equipmentCount: number;
}

// Structura erorilor transmise de endpoint-ul de creare.
export interface CreateMovementErrorResponse {
  error: string;
  field?: string;
}
