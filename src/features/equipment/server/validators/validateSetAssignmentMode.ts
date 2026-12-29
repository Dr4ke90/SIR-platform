import { EQUIPMENT_TYPES_CONFIG } from "@/features/equipment/constants/equipmentTypes";
import type { SetAssignmentModePayload } from "@/features/equipment/types/setAssignmentMode.type";

import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

// Prefixele echipamentelor acceptate în inventar.
const equipmentPrefixes = [
  ...new Set(
    Object.values(EQUIPMENT_TYPES_CONFIG).map((config) => config.prefix),
  ),
];

// Validăm formatul identificatorului de inventar.
function isValidEquipmentId(id: string): boolean {
  return equipmentPrefixes.some(
    (prefix) => id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)),
  );
}

// Validăm și normalizăm datele primite de la client.
export function validateSetAssignmentMode(
  input: unknown,
): SetAssignmentModePayload {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new RangeError("Datele operațiunii sunt invalide.");
  }

  const data = input as Record<string, unknown>;

  // Acceptăm exclusiv câmpurile necesare operațiunii.
  const allowedFields = ["equipmentIds", "assignmentMode", "reason"];

  if (Object.keys(data).some((key) => !allowedFields.includes(key))) {
    throw new RangeError("Operațiunea conține câmpuri nepermise.");
  }

  const { equipmentIds, assignmentMode, reason } = data;

  // Verificăm existența echipamentelor selectate.
  if (!Array.isArray(equipmentIds) || equipmentIds.length === 0) {
    throw new RangeError("Selectează cel puțin un echipament.");
  }

  // Limităm dimensiunea lotului înainte de procesarea identificatorilor.
  if (equipmentIds.length > EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE) {
    throw new RangeError(
      `Poți stabili modul de alocare pentru maximum ${EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE} de echipamente într-o singură operațiune.`,
    );
  }

  // Normalizăm și validăm fiecare identificator.
  const ids = equipmentIds.map((id: unknown) => {
    if (typeof id !== "string" || !isValidEquipmentId(id.trim())) {
      throw new RangeError("Identificator de echipament invalid.");
    }

    return id.trim();
  });

  // Prevenim procesarea aceluiași echipament de mai multe ori.
  if (new Set(ids).size !== ids.length) {
    throw new RangeError("Lista conține echipamente duplicate.");
  }

  // Acceptăm exclusiv modurile de alocare definite.
  if (assignmentMode !== "mobile" && assignmentMode !== "fixed") {
    throw new RangeError("Mod de alocare invalid.");
  }

  // Motivul este obligatoriu pentru trasabilitatea operațiunii.
  if (typeof reason !== "string" || !reason.trim()) {
    throw new RangeError("Motivul operațiunii este obligatoriu.");
  }

  if (reason.trim().length > 500) {
    throw new RangeError("Motivul nu poate depăși 500 de caractere.");
  }

  return {
    equipmentIds: ids,
    assignmentMode,
    reason: reason.trim(),
  };
}
