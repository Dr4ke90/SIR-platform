import type { SessionUser } from "@/features/auth/types/loginData.type";

import type { MovementType } from "@/features/movements/types/movement.type";

import type { MovementClientQuery } from "@/features/movements/types/movementQuery.type";

// Rădăcina tuturor interogărilor modulului Mișcări.
const MOVEMENT_ROOT_KEY = ["movements"] as const;

// Proprietățile relevante pentru separarea cache-ului
// în funcție de utilizator și permisiuni.
type MovementQueryUser = Pick<SessionUser, "id" | "role" | "rights">;

// Construim o reprezentare stabilă a contextului de acces.
function getAccessScope(user: MovementQueryUser | null) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    role: user.role,
    rights: [...new Set(user.rights)].sort(),
  };
}

// Centralizăm cheile TanStack Query ale modulului.
export const movementQueryKeys = {
  // Toate interogările modulului.
  all: MOVEMENT_ROOT_KEY,

  // Toate listele paginate de procese-verbale.
  lists: () => [...MOVEMENT_ROOT_KEY, "list"] as const,

  // Lista corespunzătoare utilizatorului și filtrelor active.
  list: (user: MovementQueryUser | null, query: MovementClientQuery) =>
    [...MOVEMENT_ROOT_KEY, "list", getAccessScope(user), query] as const,

  // Toate interogările pentru statisticile mișcărilor.
  statisticsRoot: () => [...MOVEMENT_ROOT_KEY, "statistics"] as const,

  // Statisticile corespunzătoare utilizatorului
  // și permisiunilor sale actuale.
  statistics: (user: MovementQueryUser | null) =>
    [...MOVEMENT_ROOT_KEY, "statistics", getAccessScope(user)] as const,

  // Toate previzualizările numerelor de document.
  previews: () => [...MOVEMENT_ROOT_KEY, "preview-id"] as const,

  // Previzualizarea pentru un anumit tip de mișcare.
  preview: (type: MovementType | "") =>
    [...MOVEMENT_ROOT_KEY, "preview-id", type] as const,
};
