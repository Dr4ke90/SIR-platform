import type { SessionUser } from "@/features/auth/types/loginData.type";

import type { ResolveEquipmentSelectionRequest } from "@/features/equipment/types/equipmentSelection.type";

import type { EquipmentQuery } from "@/features/equipment/types/equipmentQuery.type";

// ============================================================
// CHEIA PRINCIPALĂ A INVENTARULUI
// ============================================================

// Toate echipamentele companiei utilizează aceeași rădăcină.
// Separarea departamentelor și gestiunilor se face prin filtre.
const EQUIPMENT_ROOT_KEY = ["equipment"] as const;

// ============================================================
// CONTEXTUL DE AUTORIZARE
// ============================================================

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

// ============================================================
// CHEILE DE CACHE ALE INVENTARULUI
// ============================================================

export const equipmentQueryKeys = {
  // Toate interogările modulului Equipment.
  all: EQUIPMENT_ROOT_KEY,

  // ----------------------------------------------------------
  // LISTA COMPLETĂ TEMPORARĂ
  // ----------------------------------------------------------

  // Păstrăm temporar lista completă pentru modulele
  // care nu au fost migrate la interogări optimizate.
  legacyLists: () => [...EQUIPMENT_ROOT_KEY, "legacy-list"] as const,

  legacyList: (user: EquipmentQueryUser | null) =>
    [...EQUIPMENT_ROOT_KEY, "legacy-list", getAccessScope(user)] as const,

  // ----------------------------------------------------------
  // LISTELE PAGINATE
  // ----------------------------------------------------------

  lists: () => [...EQUIPMENT_ROOT_KEY, "list"] as const,

  list: (user: EquipmentQueryUser | null, query: EquipmentQuery) =>
    [...EQUIPMENT_ROOT_KEY, "list", getAccessScope(user), query] as const,

  // ----------------------------------------------------------
  // STATISTICILE INVENTARULUI
  // ----------------------------------------------------------

  statisticsRoot: () => [...EQUIPMENT_ROOT_KEY, "statistics"] as const,

  statistics: (user: EquipmentQueryUser | null) =>
    [...EQUIPMENT_ROOT_KEY, "statistics", getAccessScope(user)] as const,

  // ----------------------------------------------------------
  // SELECȚIILE GLOBALE
  // ----------------------------------------------------------

  selectionRoot: () => [...EQUIPMENT_ROOT_KEY, "selection"] as const,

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

  // ----------------------------------------------------------
  // DETALIILE ECHIPAMENTELOR
  // ----------------------------------------------------------

  details: () => [...EQUIPMENT_ROOT_KEY, "detail"] as const,

  detail: (user: EquipmentQueryUser | null, id: string) =>
    [...EQUIPMENT_ROOT_KEY, "detail", getAccessScope(user), id] as const,
};
