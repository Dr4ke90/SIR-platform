import type { ClientSession } from "mongoose";

import { assets } from "@/features/equipment/server/repositories/equipmentCustodyRepo";

import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type { CreateMovementItem } from "@/features/movements/types/createMovement.type";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Identificăm echipamentele incluse în procesul-verbal
// și păstrăm ordinea în care au fost introduse în formular.
export async function resolveMovementEquipment(
  items: readonly CreateMovementItem[],
  session: ClientSession,
): Promise<CustodyEquipment[]> {
  // Un proces-verbal trebuie să conțină cel puțin un echipament.
  if (items.length === 0) {
    throw new MovementError(
      "Procesul-verbal trebuie să conțină cel puțin un echipament.",
      400,
      "items",
    );
  }

  // Extragem identificatorii echipamentelor validate anterior.
  const equipmentIds = items.map((item) => item.equipmentId);

  // Prevenim procesarea multiplă a aceluiași echipament.
  if (new Set(equipmentIds).size !== equipmentIds.length) {
    throw new MovementError(
      "Lista conține echipamente duplicate.",
      400,
      "items",
    );
  }

  // Încărcăm toate echipamentele printr-o singură interogare.
  const equipment = await assets(equipmentIds, session);

  // Indexăm echipamentele după identificator pentru
  // acces rapid și reconstruirea ordinii originale.
  const equipmentMap = new Map<string, CustodyEquipment>();

  for (const item of equipment) {
    // Prevenim procesarea unor înregistrări ambigue
    // dacă există identificatori duplicați în inventar.
    if (equipmentMap.has(item.id)) {
      throw new MovementError(
        "Există identificatori duplicați în inventar.",
        409,
        "items",
      );
    }

    equipmentMap.set(item.id, item);
  }

  // Verificăm existența fiecărui echipament și reconstruim
  // lista în ordinea stabilită în procesul-verbal.
  return equipmentIds.map((equipmentId, index) => {
    const item = equipmentMap.get(equipmentId);

    if (!item) {
      throw new MovementError(
        `Echipamentul ${equipmentId} nu există în inventar.`,
        404,
        `items.${index}.equipmentId`,
      );
    }

    return item;
  });
}
