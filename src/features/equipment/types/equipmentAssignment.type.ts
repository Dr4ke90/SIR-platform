// Statusurile operaționale ale echipamentelor.
export const statuses = [
  "Disponibil",
  "Atribuit",
  "Defect",
  "În service",
  "Casat",
] as const;

export type StockStatus = (typeof statuses)[number];

// Operațiunile care pot genera evenimente în istoricul gestiunii.
export const STOCK_HISTORY_ACTIONS = [
  "Recepție",
  "Preluare în gestiune",
  "Predare",
  "Retur",
  "Schimbare status",
] as const;

export type StockHistoryAction = (typeof STOCK_HISTORY_ACTIONS)[number];

// Structura unui eveniment din istoricul operațional.
export interface StockHistoryEntry {
  _id?: string;

  // Informații despre operațiune.
  at: string;
  actor: string;
  actorName?: string | null;
  action: string;
  reason?: string;

  // Documentul asociat operațiunii.
  documentId?: string;

  // Statusul anterior și statusul rezultat.
  from?: string;
  to?: string;

  // Referințele asociate operațiunii.
  stockroomId?: string;
  employee?: string;
  project?: string;
  departmentId?: string;
  locationId?: string;
}

// Structura publică a unui eveniment din istoricul operațional.
// Excludem identificatorul intern al operatorului.
export type StockHistoryItem = Omit<StockHistoryEntry, "actor">;

// Informațiile despre gestiunea și alocarea echipamentului.
export interface Assignment<
  THistory extends StockHistoryItem = StockHistoryItem,
> {
  // Identificatorii entităților asociate.
  stockroomId?: string | null;
  departmentId?: string | null;
  locationId?: string | null;
  originRoomId?: string;

  // Denumirile entităților asociate.
  stockroomName?: string;
  departmentName?: string;
  locationName?: string;

  // Statusul operațional.
  stockStatus?: StockStatus;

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
