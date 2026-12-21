import "server-only";

import { getUserNamesByIds } from "@/features/users/server/repositories/usersRepo";

import type { StockHistoryEntry } from "@/features/equipment/types/equipmentAssignment.type";
import type { Access } from "@/features/permissions/policy";

import { serializeStockHistory } from "@/features/equipment/server/serializers/serializeStockHistory";


// Structura minimă necesară pentru identificarea operatorilor.
interface EquipmentWithHistory {
  stockHistory?: StockHistoryEntry[];
}

// Construim dicționarul operatorilor din istoricul echipamentelor.
export async function getStockHistoryActors(
  equipment: readonly EquipmentWithHistory[],
): Promise<ReadonlyMap<string, string>> {
  // Colectăm identificatorii unici ai operatorilor.
  const actorIds = new Set<string>();

  for (const item of equipment) {
    for (const event of item.stockHistory ?? []) {
      if (event.actor) {
        actorIds.add(event.actor);
      }
    }
  }

  // Evităm interogarea dacă nu există operatori.
  if (actorIds.size === 0) {
    return new Map<string, string>();
  }

  // Citim toți operatorii printr-o singură interogare.
  const actors = await getUserNamesByIds([...actorIds]);

  // Construim dicționarul ID → nume.
  return new Map(actors.map((actor) => [actor.id, actor.name]));
}

// Completăm evenimentele cu numele operatorilor.
export function enrichStockHistory(
  history: StockHistoryEntry[] | undefined,
  actors: ReadonlyMap<string, string>,
): StockHistoryEntry[] {
  return (history ?? []).map((event) => ({
    ...event,
    actorName: actors.get(event.actor) ?? null,
  }));
}


// Pregătim istoricul public pentru o listă de echipamente.
// Apelăm funcția doar după verificarea accesului la echipamente.
export async function prepareEquipmentHistory<
  T extends EquipmentWithHistory,
>(
  equipment: readonly T[],
  user: Access,
) {
  // Identificăm operatorii printr-o singură interogare.
  const actors = await getStockHistoryActors(equipment);

  return equipment.map((item) => {
    // Completăm evenimentele cu numele operatorilor.
    const history = enrichStockHistory(
      item.stockHistory,
      actors,
    );

    // Separăm istoricul persistent de proprietățile publice.
    const { stockHistory: _history, ...properties } = item;

    return {
      ...properties,

      // Aplicăm regulile de vizibilitate ale istoricului.
      stockHistory: serializeStockHistory(history, user),
    };
  });
}