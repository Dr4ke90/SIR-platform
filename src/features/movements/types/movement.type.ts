import type { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import type {
  MovementParty,
  EmployeeMovementParty,
  StockroomMovementParty,
} from "@/features/movements/types/movementParty.type";

import type {
  MovementItem,
  MovementItemDocument,
  HandoverMovementItem,
  ReturnMovementItem,
} from "@/features/movements/types/movementItem.type";

// Tipurile de mișcări acceptate.
export type MovementType = keyof typeof MOVEMENT_TYPES;

// Prefixele documentelor de mișcare.
export type MovementPrefix = (typeof MOVEMENT_TYPES)[MovementType]["prefix"];

// Proprietățile comune tuturor proceselor-verbale.
interface MovementBase {
  // Identificarea documentului.
  id: string;
  date: Date;

  // Identificatorul operațiunii pentru corelarea logurilor.
  operationId: string;

  // Observațiile generale ale documentului.
  notes?: string;

  // Informații despre creatorul documentului.
  createdBy: string;
  createdByName: string;

  // Informații despre ultima modificare.
  updatedBy?: string | null;

  // Marcajele temporale gestionate de Mongoose.
  createdAt: Date;
  updatedAt: Date;
}

// Predare dintr-o gestiune către un angajat.
export interface HandoverMovement extends MovementBase {
  type: "handover";
  source: StockroomMovementParty;
  destination: EmployeeMovementParty;
  items: HandoverMovementItem[];
}

// Retur de la un angajat către o gestiune.
export interface ReturnMovement extends MovementBase {
  type: "return";
  source: EmployeeMovementParty;
  destination: StockroomMovementParty;
  items: ReturnMovementItem[];
}

// Transfer de echipamente între doi angajați.
export interface EmployeeTransferMovement extends MovementBase {
  type: "employeeTransfer";
  source: EmployeeMovementParty;
  destination: EmployeeMovementParty;
  items: MovementItem[];
}

// Transfer de echipamente între două gestiuni.
export interface StockroomTransferMovement extends MovementBase {
  type: "stockroomTransfer";
  source: StockroomMovementParty;
  destination: StockroomMovementParty;
  items: MovementItem[];
}

// Transfer între locații cu păstrarea responsabilului.
export interface LocationTransferMovement extends MovementBase {
  type: "locationTransfer";
  source: EmployeeMovementParty;
  destination: EmployeeMovementParty;
  items: MovementItem[];
}

// Transfer între proiecte cu păstrarea responsabilului.
export interface ProjectTransferMovement extends MovementBase {
  type: "projectTransfer";
  source: EmployeeMovementParty;
  destination: EmployeeMovementParty;
  items: MovementItem[];
}

// Schimbarea responsabilului echipamentelor fixe.
// Ambii participanți păstrează același context organizațional.
export interface ResponsibilityTransferMovement extends MovementBase {
  type: "responsibilityTransfer";

  source: EmployeeMovementParty;

  destination: EmployeeMovementParty;

  // Operațiunea este permisă exclusiv echipamentelor fixe.
  items: (MovementItem & {
    assignmentMode: "fixed";
  })[];
}

// Structura principală a unui proces-verbal.
export type Movement =
  | HandoverMovement
  | ReturnMovement
  | EmployeeTransferMovement
  | StockroomTransferMovement
  | LocationTransferMovement
  | ProjectTransferMovement
  | ResponsibilityTransferMovement;

// Structura comună utilizată de modelul Mongoose.
// Compatibilitatea participanților și a echipamentelor
// este verificată în funcție de tipul operațiunii.
export interface MovementDocument extends MovementBase {
  type: MovementType;
  source: MovementParty;
  destination: MovementParty;
  items: MovementItemDocument[];
}
