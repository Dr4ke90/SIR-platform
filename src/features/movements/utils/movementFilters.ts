import { MOVEMENT_FILTERS } from "@/features/movements/constants/movementFilters";

// Identifică filtrul activ din URL.
// Dacă valoarea lipsește sau este invalidă, folosește filtrul implicit.
export function getMovementFilter(value: string | null) {
  return (
    MOVEMENT_FILTERS.find((filter) => filter.key === value) ??
    MOVEMENT_FILTERS[0]
  );
}
