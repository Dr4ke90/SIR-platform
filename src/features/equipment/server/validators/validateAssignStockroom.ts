import { EQUIPMENT_TYPES_CONFIG } from "@/features/equipment/constants/equipmentTypes";
import { StockError } from "@/features/stockrooms/server/services/stockroomService";
import type { AssignStockroomPayload } from "@/features/equipment/types/assignStockroom.type";
import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

// Extragem prefixele de inventar acceptate.
const equipmentPrefixes = [
  ...new Set(
    Object.values(EQUIPMENT_TYPES_CONFIG).map((config) => config.prefix),
  ),
];

// Verificăm formatul identificatorului de inventar.
function isValidEquipmentId(id: string): boolean {
  return equipmentPrefixes.some(
    (prefix) => id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)),
  );
}

// Validăm și normalizăm datele pentru preluarea în gestiune.
export function validateAssignStockroom(
  input: unknown,
): AssignStockroomPayload {
  // Acceptăm exclusiv un obiect valid.
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new StockError("Datele operațiunii sunt invalide.");
  }

  const data = input as Record<string, unknown>;

  // Limităm proprietățile acceptate de la client.
  const allowedFields = ["equipmentIds", "stockroomId", "status", "reason"];

  if (Object.keys(data).some((key) => !allowedFields.includes(key))) {
    throw new StockError("Operațiunea conține câmpuri nepermise.");
  }

  const { equipmentIds, stockroomId, status, reason } = data;

  // Verificăm existența echipamentelor selectate.
  if (!Array.isArray(equipmentIds) || equipmentIds.length === 0) {
    throw new StockError("Selectează cel puțin un echipament.");
  }

  // Limităm dimensiunea lotului înainte de procesarea identificatorilor.
  if (equipmentIds.length > EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT) {
    throw new StockError(
      `Poți prelua în gestiune maximum ${EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT} de echipamente într-o singură operațiune.`,
    );
  }

  // Validăm și normalizăm identificatorii echipamentelor.
  const ids = equipmentIds.map((id: unknown, index: number) => {
    if (typeof id !== "string" || !isValidEquipmentId(id.trim())) {
      throw new StockError(
        `Identificator de echipament invalid la poziția ${index + 1}.`,
      );
    }

    return id.trim();
  });

  // Prevenim procesarea duplicată a echipamentelor.
  if (new Set(ids).size !== ids.length) {
    throw new StockError("Lista conține echipamente duplicate.");
  }

  // Verificăm identificatorul gestiunii destinație.
  if (typeof stockroomId !== "string" || !stockroomId.trim()) {
    throw new StockError("Selectează o gestiune.");
  }

  if (stockroomId.trim().length > 120) {
    throw new StockError("Identificatorul gestiunii este invalid.");
  }

  // Preluarea inițială multiplă permite statusul Disponibil.
  if (status !== "Disponibil") {
    throw new StockError(
      "Statusul selectat nu este permis pentru preluarea în gestiune.",
    );
  }

  // Motivul este obligatoriu pentru istoricul operațiunii.
  if (typeof reason !== "string" || !reason.trim()) {
    throw new StockError("Motivul operațiunii este obligatoriu.");
  }

  if (reason.trim().length > 500) {
    throw new StockError("Motivul nu poate depăși 500 de caractere.");
  }

  // Returnăm exclusiv proprietățile validate.
  return {
    equipmentIds: ids,
    stockroomId: stockroomId.trim(),
    status,
    reason: reason.trim(),
  };
}
