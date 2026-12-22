import { MovementError } from "@/features/movements/server/errors/MovementError";

import { MOVEMENT_QUERY_PARAMS } from "@/features/movements/constants/movementQuery.constants";

import { validateMovementPagination } from "@/features/movements/server/validators/validateMovementPagination";

import { validateMovementFilters } from "@/features/movements/server/validators/validateMovementFilters";

import type { MovementQuery } from "@/features/movements/types/movementQuery.type";

// Construim o singură dată lista parametrilor acceptați.
const allowedParams = new Set<string>(MOVEMENT_QUERY_PARAMS);

// Verificăm dacă interogarea conține exclusiv parametri
// acceptați și dacă fiecare parametru apare o singură dată.
function validateQueryParams(params: URLSearchParams): void {
  const receivedParams = new Set<string>();

  for (const key of params.keys()) {
    // Respingem parametrii care nu fac parte din contractul API.
    if (!allowedParams.has(key)) {
      throw new MovementError(
        "Interogarea conține un parametru neacceptat.",
        400,
      );
    }

    // Prevenim interpretarea ambiguă a parametrilor duplicați.
    if (receivedParams.has(key)) {
      throw new MovementError(
        `Parametrul "${key}" nu poate fi transmis de mai multe ori.`,
        400,
        key,
      );
    }

    receivedParams.add(key);
  }
}

// Validăm și normalizăm interogarea completă
// pentru listarea proceselor-verbale.
export function validateMovementQuery(params: URLSearchParams): MovementQuery {
  // Verificăm structura generală a interogării.
  validateQueryParams(params);

  // Validăm paginarea și sortarea.
  const pagination = validateMovementPagination(params);

  // Validăm filtrele de căutare.
  const filters = validateMovementFilters(params);

  // Returnăm interogarea pregătită pentru repository.
  return {
    ...pagination,
    filters,
  };
}
