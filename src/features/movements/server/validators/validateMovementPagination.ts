import { MovementError } from "@/features/movements/server/errors/MovementError";

import {
  MOVEMENT_PAGINATION,
  MOVEMENT_SORT_FIELDS,
  MOVEMENT_SORT_DIRECTIONS,
  MOVEMENT_DEFAULT_SORT,
} from "@/features/movements/constants/movementQuery.constants";

import type {
  MovementQuery,
  MovementSortField,
  MovementSortDirection,
} from "@/features/movements/types/movementQuery.type";

// Extragem proprietățile asociate paginării și sortării
// din contractul existent al interogării.
type MovementPagination = Required<
  Pick<MovementQuery, "page" | "pageSize" | "sortBy" | "sortDirection">
>;

// Validăm un parametru numeric întreg și pozitiv.
function validatePositiveInteger(
  value: string | null,
  defaultValue: number,
  field: string,
): number {
  // Folosim valoarea implicită dacă parametrul lipsește.
  if (value === null) {
    return defaultValue;
  }

  // Acceptăm exclusiv valori numerice întregi.
  if (!/^[1-9]\d*$/.test(value)) {
    throw new MovementError(
      "Valoarea trebuie să fie un număr întreg pozitiv.",
      400,
      field,
    );
  }

  const parsedValue = Number(value);

  // Prevenim depășirea limitei numerice JavaScript.
  if (!Number.isSafeInteger(parsedValue)) {
    throw new MovementError(
      "Valoarea numerică depășește limita permisă.",
      400,
      field,
    );
  }

  return parsedValue;
}

// Validăm câmpul utilizat pentru sortare.
function validateSortField(value: string | null): MovementSortField {
  if (value === null) {
    return MOVEMENT_DEFAULT_SORT.field;
  }

  const field = MOVEMENT_SORT_FIELDS.find((item) => item === value);

  if (!field) {
    throw new MovementError("Câmpul de sortare este invalid.", 400, "sortBy");
  }

  return field;
}

// Validăm direcția de sortare.
function validateSortDirection(value: string | null): MovementSortDirection {
  if (value === null) {
    return MOVEMENT_DEFAULT_SORT.direction;
  }

  const direction = MOVEMENT_SORT_DIRECTIONS.find((item) => item === value);

  if (!direction) {
    throw new MovementError(
      "Direcția de sortare este invalidă.",
      400,
      "sortDirection",
    );
  }

  return direction;
}

// Validăm parametrii de paginare și sortare
// primiți prin intermediul cererii HTTP.
export function validateMovementPagination(
  params: URLSearchParams,
): MovementPagination {
  const page = validatePositiveInteger(
    params.get("page"),
    MOVEMENT_PAGINATION.DEFAULT_PAGE,
    "page",
  );

  const pageSize = validatePositiveInteger(
    params.get("pageSize"),
    MOVEMENT_PAGINATION.DEFAULT_PAGE_SIZE,
    "pageSize",
  );

  // Limităm numărul documentelor returnate într-o singură cerere.
  if (pageSize > MOVEMENT_PAGINATION.MAX_PAGE_SIZE) {
    throw new MovementError(
      `Se pot solicita maximum ${MOVEMENT_PAGINATION.MAX_PAGE_SIZE} de documente pe pagină.`,
      400,
      "pageSize",
    );
  }

  // Verificăm dacă numărul documentelor omise prin paginare
  // poate fi reprezentat în siguranță.
  const skip = (page - 1) * pageSize;

  if (!Number.isSafeInteger(skip)) {
    throw new MovementError(
      "Numărul paginii depășește limita permisă.",
      400,
      "page",
    );
  }

  return {
    page,
    pageSize,
    sortBy: validateSortField(params.get("sortBy")),
    sortDirection: validateSortDirection(params.get("sortDirection")),
  };
}
