// Entitățile pentru care putem înregistra modificări.
// Entitățile acceptate de sistemul centralizat de loguri.
export const CHANGE_LOG_ENTITIES = [
  "equipment",
  "employee",
  "project",
  "department",
  "location",
  "stockroom",
] as const;

// Generăm tipul TypeScript din lista entităților acceptate.
export type ChangeLogEntity = (typeof CHANGE_LOG_ENTITIES)[number];

// Descrie modificarea unei proprietăți.
export interface FieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

// Structura unei înregistrări din istoricul modificărilor.
export interface ChangeLog {
  id: string;
  operationId: string;
  entityType: ChangeLogEntity;
  entityId: string;
  userId: string;
  modifiedAt: Date;
  changes: FieldChange[];
}

// Datele necesare serviciului pentru generarea unui log.
export interface CreateChangeLogInput {
  operationId: string;
  entityType: ChangeLogEntity;
  entityId: string;
  userId: string;
  changes: FieldChange[];
}

// Parametrii utilizați pentru citirea istoricului unei entități.
export interface GetChangeLogsParams {
  entityType: ChangeLogEntity;
  entityId: string;
  page: number;
  pageSize: number;
}

// Structura unei înregistrări transmisă către interfață.
export interface ChangeLogItem {
  id: string;
  operationId: string;
  authorName: string | null;
  modifiedAt: string;
  changes: FieldChange[];
}

// Informațiile necesare pentru paginarea istoricului.
export interface ChangeLogPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

// Răspunsul API pentru istoricul modificărilor.
export interface ChangeLogResponse {
  items: ChangeLogItem[];
  pagination: ChangeLogPagination;
}
