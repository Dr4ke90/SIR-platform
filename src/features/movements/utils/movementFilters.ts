import { MOVEMENT_FILTERS } from "@/features/movements/constants/movementFilters";

import type { MovementType } from "@/features/movements/types/movement.type";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

// Identificăm filtrul selectat prin parametrul din URL.
// Pentru valori necunoscute revenim la toate documentele.
export function getMovementFilter(value: string | null) {
  return (
    MOVEMENT_FILTERS.find((filter) => filter.key === value) ??
    MOVEMENT_FILTERS[0]
  );
}

// Verificăm dacă o operațiune aparține grupului selectat.
export function matchesMovementFilter(
  type: MovementType,
  filter: string | null,
): boolean {
  const selected = getMovementFilter(filter);

  if (!selected.key) {
    return true;
  }

  return selected.types.some((movementType) => movementType === type);
}

// Filtrăm procesele-verbale afișate în tabel.
export function filterMovements(
  movements: MovementListItem[],
  filter: string | null,
): MovementListItem[] {
  const selected = getMovementFilter(filter);

  if (!selected.key) {
    return movements;
  }

  return movements.filter((movement) =>
    selected.types.some((type) => type === movement.type),
  );
}

// Calculăm numărul documentelor pentru fiecare grup din navbar.
export function getMovementCounts(
  movements: readonly MovementListItem[],
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const filter of MOVEMENT_FILTERS) {
    counts[filter.key] = filter.key
      ? movements.filter((movement) =>
          filter.types.some((type) => type === movement.type),
        ).length
      : movements.length;
  }

  return counts;
}
