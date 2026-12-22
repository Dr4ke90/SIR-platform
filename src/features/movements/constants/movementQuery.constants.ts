import type {
  MovementSortField,
  MovementSortDirection,
} from "@/features/movements/types/movementQuery.type";

// Configurația implicită pentru paginarea proceselor-verbale.
export const MOVEMENT_PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 100,
} as const;

// Câmpurile acceptate pentru sortarea proceselor-verbale.
export const MOVEMENT_SORT_FIELDS = [
  "id",
  "date",
  "createdAt",
] as const satisfies readonly MovementSortField[];

// Direcțiile de sortare acceptate.
export const MOVEMENT_SORT_DIRECTIONS = [
  "asc",
  "desc",
] as const satisfies readonly MovementSortDirection[];

// Configurația implicită pentru sortare.
export const MOVEMENT_DEFAULT_SORT = {
  field: "date",
  direction: "desc",
} as const satisfies {
  field: MovementSortField;
  direction: MovementSortDirection;
};


// Parametrii acceptați de endpoint-ul de listare a mișcărilor.
export const MOVEMENT_QUERY_PARAMS = [
  "page",
  "pageSize",
  "sortBy",
  "sortDirection",
  "id",
  "type",
  "dateFrom",
  "dateTo",
  "employeeId",
  "stockroomId",
  "projectId",
  "departmentId",
  "locationId",
  "equipmentId",
  "createdBy",
] as const;
