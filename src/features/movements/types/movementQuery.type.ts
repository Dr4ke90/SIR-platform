import type { MovementType } from "@/features/movements/types/movement.type";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

// Filtrele disponibile pentru căutarea proceselor-verbale.
export interface MovementFilters {
  id?: string;
  type?: MovementType;

  // Filtrarea după intervalul calendaristic.
  dateFrom?: Date;
  dateTo?: Date;

  // Filtrarea după participanții la operațiune.
  employeeId?: string;
  stockroomId?: string;
  projectId?: string;
  departmentId?: string;
  locationId?: string;

  // Filtrarea după echipamentul inclus în document.
  equipmentId?: string;

  // Filtrarea după autorul documentului.
  createdBy?: string;
}

// Câmpurile după care permitem sortarea documentelor.
export type MovementSortField = "id" | "date" | "createdAt";

// Direcția de sortare.
export type MovementSortDirection = "asc" | "desc";

// Parametrii unei interogări paginate.
export interface MovementQuery {
  filters?: MovementFilters;

  page: number;
  pageSize: number;

  sortBy?: MovementSortField;
  sortDirection?: MovementSortDirection;
}

// Rezultatul unei interogări paginate.
export interface MovementQueryResult {
  data: MovementListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Filtrele transmise de client către API.
// Datele calendaristice folosesc formatul YYYY-MM-DD.
export interface MovementClientFilters extends Omit<
  MovementFilters,
  "dateFrom" | "dateTo"
> {
  dateFrom?: string;
  dateTo?: string;
}

// Parametrii utilizați pentru solicitarea listei din interfață.
export interface MovementClientQuery extends Omit<MovementQuery, "filters"> {
  filters?: MovementClientFilters;
}

// Reprezentarea unui proces-verbal în răspunsul JSON.
export interface MovementListApiItem extends Omit<
  MovementListItem,
  "date" | "createdAt"
> {
  date: string;
  createdAt: string;
}

// Răspunsul HTTP paginat primit de la server.
export interface MovementListApiResponse extends Omit<
  MovementQueryResult,
  "data"
> {
  data: MovementListApiItem[];
}
