import {
  EQUIPMENT_PAGINATION_CONFIG,
  EQUIPMENT_QUERY_LIMITS,
  EQUIPMENT_QUERY_PARAMS,
} from "@/features/equipment/constants/equipmentQuery.constants";
import { EQUIPMENT_GLOBAL_SEARCH_CONFIG } from "@/features/equipment/constants/equipmentSearch.constants";
import type { EquipmentQuery } from "@/features/equipment/types/equipmentQuery.type";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { validateEquipmentFilters } from "@/features/equipment/server/validators/validateEquipmentFilters";

import {
  PaginationError,
  validatePagination,
} from "@/shared/server/validators/validatePagination";

// Construim o singură dată lista parametrilor acceptați.
const ALLOWED_PARAMS = new Set<string>(EQUIPMENT_QUERY_PARAMS);

// Verificăm dacă cererea conține exclusiv parametri acceptați.
function validateQueryParams(params: URLSearchParams): void {
  for (const field of params.keys()) {
    if (!ALLOWED_PARAMS.has(field)) {
      throw new EquipmentQueryError(
        "Cererea conține un parametru necunoscut.",
        400,
        field,
      );
    }
  }
}

// Validăm și normalizăm textul utilizat pentru căutarea globală.
function validateSearch(params: URLSearchParams): string | undefined {
  const values = params.getAll("search");

  // Căutarea globală este opțională.
  if (values.length === 0) {
    return undefined;
  }

  // Respingem transmiterea repetată a parametrului.
  if (values.length > 1) {
    throw new EquipmentQueryError(
      "Parametrul de căutare nu poate fi specificat de mai multe ori.",
      400,
      "search",
    );
  }

  const search = values[0].trim();

  // O căutare goală este echivalentă cu lipsa căutării.
  if (search.length < EQUIPMENT_GLOBAL_SEARCH_CONFIG.MIN_LENGTH) {
    return undefined;
  }

  // Limităm lungimea textului introdus.
  if (search.length > EQUIPMENT_QUERY_LIMITS.MAX_SEARCH_LENGTH) {
    throw new EquipmentQueryError(
      `Căutarea poate conține maximum ${EQUIPMENT_QUERY_LIMITS.MAX_SEARCH_LENGTH} de caractere.`,
      400,
      "search",
    );
  }

  return search;
}

// Validăm integral parametrii solicitați pentru lista inventarului.
export function validateEquipmentQuery(
  params: URLSearchParams,
): EquipmentQuery {
  // Respingem parametrii necunoscuți înainte de procesare.
  validateQueryParams(params);

  try {
    // Reutilizăm validatorul comun pentru paginare și sortare.
    const pagination = validatePagination(params, EQUIPMENT_PAGINATION_CONFIG);

    // Validăm căutarea globală.
    const search = validateSearch(params);

    // Validăm filtrele specifice inventarului.
    const filters = validateEquipmentFilters(params);

    // Returnăm exclusiv parametrii validați și normalizați.
    return {
      ...pagination,
      search,
      filters,
    };
  } catch (error) {
    // Uniformizăm erorile de paginare cu erorile modulului.
    if (error instanceof PaginationError) {
      throw new EquipmentQueryError(
        error.message,
        error.statusCode,
        error.field,
      );
    }

    // Propagăm celelalte erori fără a le modifica.
    throw error;
  }
}
