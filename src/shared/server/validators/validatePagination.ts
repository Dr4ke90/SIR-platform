import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from "@/shared/constants/pagination.constants";

import type {
  PaginationParams,
  SortDirection,
  SortParams,
} from "@/shared/types/pagination.type";

// Configurația sortării furnizată de fiecare modul.
interface PaginationConfig<TSortField extends string> {
  sortFields: readonly TSortField[];
  defaultSortField: TSortField;
  defaultSortDirection: SortDirection;
}

// Rezultatul validării conține toate proprietățile obligatorii.
type ValidatedPagination<TSortField extends string> = PaginationParams &
  Required<SortParams<TSortField>>;

// Eroare specifică validării parametrilor de paginare.
export class PaginationError extends Error {
  readonly statusCode = 400;

  constructor(
    message: string,
    readonly field: string,
  ) {
    super(message);
    this.name = "PaginationError";
  }
}

// Citim un parametru și respingem valorile duplicate.
function getSingleParam(params: URLSearchParams, field: string): string | null {
  const values = params.getAll(field);

  if (values.length > 1) {
    throw new PaginationError(
      "Parametrul nu poate fi specificat de mai multe ori.",
      field,
    );
  }

  return values[0] ?? null;
}

// Acceptăm exclusiv numere întregi pozitive.
function validatePositiveInteger(
  value: string | null,
  defaultValue: number,
  field: string,
): number {
  // Aplicăm valoarea implicită doar dacă parametrul lipsește.
  if (value === null) {
    return defaultValue;
  }

  if (!/^[1-9]\d*$/.test(value)) {
    throw new PaginationError(
      "Valoarea trebuie să fie un număr întreg pozitiv.",
      field,
    );
  }

  const parsedValue = Number(value);

  // Prevenim depășirea limitei numerice JavaScript.
  if (!Number.isSafeInteger(parsedValue)) {
    throw new PaginationError(
      "Valoarea numerică depășește limita permisă.",
      field,
    );
  }

  return parsedValue;
}

// Validăm paginarea și sortarea conform configurației modulului.
export function validatePagination<TSortField extends string>(
  params: URLSearchParams,
  config: PaginationConfig<TSortField>,
): ValidatedPagination<TSortField> {
  // Validăm numărul paginii.
  const page = validatePositiveInteger(
    getSingleParam(params, "page"),
    DEFAULT_PAGE,
    "page",
  );

  // Validăm dimensiunea paginii.
  const pageSize = validatePositiveInteger(
    getSingleParam(params, "pageSize"),
    DEFAULT_PAGE_SIZE,
    "pageSize",
  );

  // Limităm volumul de date solicitat într-o singură cerere.
  if (pageSize > MAX_PAGE_SIZE) {
    throw new PaginationError(
      `Dimensiunea maximă a paginii este ${MAX_PAGE_SIZE}.`,
      "pageSize",
    );
  }

  // Verificăm dacă poziția de început poate fi calculată în siguranță.
  const skip = (page - 1) * pageSize;

  if (!Number.isSafeInteger(skip)) {
    throw new PaginationError(
      "Numărul paginii depășește limita permisă.",
      "page",
    );
  }

  // Permitem exclusiv câmpurile de sortare declarate de modul.
  const requestedSortField =
    getSingleParam(params, "sortBy") ?? config.defaultSortField;

  const sortBy = config.sortFields.find(
    (field) => field === requestedSortField,
  );

  if (!sortBy) {
    throw new PaginationError("Câmpul de sortare este invalid.", "sortBy");
  }

  // Validăm direcția de sortare.
  const sortDirection =
    getSingleParam(params, "sortDirection") ?? config.defaultSortDirection;

  if (sortDirection !== "asc" && sortDirection !== "desc") {
    throw new PaginationError(
      "Direcția de sortare este invalidă.",
      "sortDirection",
    );
  }

  return {
    page,
    pageSize,
    sortBy,
    sortDirection,
  };
}
