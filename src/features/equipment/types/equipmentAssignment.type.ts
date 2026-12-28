// Statusurile operaționale ale echipamentelor.
export const statuses = [
  "Disponibil",
  "Atribuit",
  "Defect",
  "În service",
  "De casat",
  "Pierdut",
  "Casat",
] as const;

export type StockStatus = (typeof statuses)[number];

// Statusurile care pot fi restaurate după recuperarea
// unui echipament declarat pierdut.
export type RecoverableStockStatus = Extract<
  StockStatus,
  "Disponibil" | "Atribuit" | "Defect" | "De casat"
>;

// Modul de alocare al echipamentului.
// Mobile - echipamentul urmează angajatul.
// Fixed - echipamentul rămâne la locația proiectului.
export type AssignmentMode = "mobile" | "fixed";

// Operațiunile care pot genera evenimente în istoricul gestiunii.
export const STOCK_HISTORY_ACTIONS = [
  "Recepție",
  "Preluare în gestiune",
  "Predare",
  "Retur",
  "Schimbare status",
  "Propunere pentru casare",
  "Anulare propunere de casare",
  "Stabilire mod de alocare",
  "Declarare pierdere",
  "Recuperare echipament",
] as const;

export type StockHistoryAction = (typeof STOCK_HISTORY_ACTIONS)[number];

// Structura unui eveniment din istoricul operațional.
export interface StockHistoryEntry {
  _id?: string;

  operationId?: string;

  // Informații despre operațiune.
  at: string;
  actor: string;
  actorName?: string | null;
  action: string;
  reason?: string;

  // Modul de alocare stabilit la momentul operațiunii.
  assignmentMode?: AssignmentMode;

  // Documentul asociat operațiunii.
  documentId?: string;

  // Statusul anterior și statusul rezultat.
  from?: string;
  to?: string;

  // Referințele asociate operațiunii.
  ownerDepartmentId?: string;
  stockroomId?: string;
  employee?: string;
  project?: string;
  departmentId?: string;
  locationId?: string;
}

// Structura publică a unui eveniment din istoricul operațional.
// Excludem identificatorul intern al operatorului.
export type StockHistoryItem = Omit<StockHistoryEntry, "actor">;


// Proprietățile minimale necesare identificării
// statusului anterior pierderii.
export type LossHistoryItem = Pick<
  StockHistoryEntry,
  "action" | "from" | "to"
>;

// Informațiile minimale necesare calculării
// statusului care poate fi restaurat.
export interface EquipmentLossState {
  stockStatus?: StockStatus;
  stockHistory?: readonly LossHistoryItem[];
}

// Reprezentarea minimală returnată de repository
// pentru echipamentele pierdute.
export interface EquipmentLossRecord extends EquipmentLossState {
  id: string;
}

// Informațiile despre gestiunea și alocarea echipamentului.
export interface Assignment<
  THistory extends StockHistoryItem = StockHistoryItem,
> {
  // Departamentul proprietar al echipamentului.
  // Se stabilește la recepție și se păstrează la predare și retur.
  ownerDepartmentId?: string | null;

  // Departamentul în care este utilizat echipamentul.
  departmentId?: string | null;

  // Locația fizică a echipamentului.
  locationId?: string | null;

  // Gestiunea în care se află echipamentul.
  stockroomId?: string | null;

  // Gestiunea din care a fost predat echipamentul.
  originRoomId?: string;

  // Denumirile entităților asociate, completate de serviciu.
  ownerDepartmentName?: string;
  departmentName?: string;
  locationName?: string;
  stockroomName?: string;

  // Statusul operațional.
  stockStatus?: StockStatus;

  // Modul de alocare stabilit la predarea echipamentului.
  assignmentMode?: AssignmentMode | null;

  // Istoricul operațiunilor.
  stockHistory?: THistory[];
}

// Determinăm statusul echipamentului, inclusiv pentru
// documentele vechi care nu au stockStatus definit.
export function stockLabel(
  item: Assignment & {
    custodianId?: string | null;
  },
) {
  return (
    item.stockStatus ??
    (item.custodianId && item.custodianId !== "E0000"
      ? "Atribuit"
      : "Neclasificat")
  );
}
