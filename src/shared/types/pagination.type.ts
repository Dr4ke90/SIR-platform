// Direcțiile de sortare acceptate.
export type SortDirection = "asc" | "desc";

// Parametrii comuni pentru paginarea rezultatelor.
// Numerotarea paginilor începe de la 1.
export interface PaginationParams {
  page: number;
  pageSize: number;
}

// Parametrii de sortare.
// Fiecare modul stabilește câmpurile permise.
export interface SortParams<TSortField extends string> {
  sortBy?: TSortField;
  sortDirection?: SortDirection;
}

// Contractul unei interogări paginate.
// Permite definirea filtrelor și sortării specifice fiecărui modul.
export interface PaginatedQuery<TFilters, TSortField extends string>
  extends PaginationParams, SortParams<TSortField> {
  search?: string;
  filters?: TFilters;
}

// Informațiile despre paginarea rezultatelor.
export interface PaginationMeta extends PaginationParams {
  total: number;
  totalPages: number;
}

// Rezultatul unei interogări paginate.
// Tipul articolelor este stabilit de modulul consumator.
export interface PaginatedResult<TItem> extends PaginationMeta {
  data: TItem[];
}
