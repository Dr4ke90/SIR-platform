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
