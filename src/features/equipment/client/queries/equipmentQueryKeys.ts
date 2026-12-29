import type { SessionUser } from "@/features/auth/types/loginData.type";
import type { ResolveEquipmentSelectionRequest } from "@/features/equipment/types/equipmentSelection.type";
import type { EquipmentQuery } from "@/features/equipment/types/equipmentQuery.type";

// Păstrăm cheia existentă pentru compatibilitatea cu
// invalidările utilizate în celelalte module.
const EQUIPMENT_ROOT_KEY = ["equipmentIt"] as const;

// Reținem exclusiv proprietățile relevante pentru
// identificarea contextului de autorizare.
type EquipmentQueryUser = Pick<SessionUser, "id" | "role" | "rights">;

// Construim o reprezentare stabilă a utilizatorului.
// Ordinea permisiunilor nu trebuie să genereze cache-uri diferite.
function getAccessScope(user: EquipmentQueryUser | null) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    role: user.role,
    rights: [...new Set(user.rights)].sort(),
  };
}

// Centralizăm cheile TanStack Query utilizate de inventar.
export const equipmentQueryKeys = {
  // Toate interogările modulului, inclusiv lista veche.
  all: EQUIPMENT_ROOT_KEY,

  // Toate listele paginate, indiferent de parametri.
  lists: () => [...EQUIPMENT_ROOT_KEY, "list"] as const,

  // O pagină specifică, asociată utilizatorului autentificat.
  list: (user: EquipmentQueryUser | null, query: EquipmentQuery) =>
    [...EQUIPMENT_ROOT_KEY, "list", getAccessScope(user), query] as const,

  // Toate statisticile inventarului.
  statisticsRoot: () => [...EQUIPMENT_ROOT_KEY, "statistics"] as const,

  // Statisticile utilizatorului autentificat.
  statistics: (user: EquipmentQueryUser | null) =>
    [...EQUIPMENT_ROOT_KEY, "statistics", getAccessScope(user)] as const,

  // Toate interogările pentru rezolvarea selecțiilor globale.
  selectionRoot: () => [...EQUIPMENT_ROOT_KEY, "selection"] as const,

  // Identificăm selecția prin utilizator, criteriile active,
  // excluderile individuale și numărul rezultatelor așteptate.
  selection: (
    user: EquipmentQueryUser | null,
    payload: ResolveEquipmentSelectionRequest | null,
  ) =>
    [
      ...EQUIPMENT_ROOT_KEY,
      "selection",
      getAccessScope(user),
      payload,
    ] as const,
};
