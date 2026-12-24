import { EQUIPMENT_TYPES_CONFIG } from "@/features/equipment/constants/equipmentTypes";

import { MovementError } from "@/features/movements/server/errors/MovementError";

import type { MovementType } from "@/features/movements/types/movement.type";

import {
  isRecord,
  requiredText,
  optionalText,
} from "@/features/movements/server/validators/validationHelpers";

import type {
  CreateMovementItem,
  CreateHandoverMovementItem,
  CreateReturnMovementItem,
} from "@/features/movements/types/createMovement.type";

// Extragem prefixele existente din configurația echipamentelor.
const equipmentPrefixes = new Set(
  EQUIPMENT_TYPES_CONFIG.map((config) => config.prefix),
);

// Validăm proprietățile comune ale unui echipament.
function validateBaseItem(
  item: Record<string, unknown>,
  index: number,
): CreateMovementItem {
  const field = `items.${index}`;

  const equipmentId = requiredText(
    item.equipmentId,
    "Identificatorul echipamentului este obligatoriu.",
    `${field}.equipmentId`,
  );

  // Acceptăm doar prefixele configurate în modulul Equipment,
  // urmate de o componentă numerică.
  const validId = [...equipmentPrefixes].some(
    (prefix) =>
      equipmentId.startsWith(prefix) &&
      /^\d+$/.test(equipmentId.slice(prefix.length)),
  );

  if (!validId) {
    throw new MovementError(
      "Identificatorul echipamentului este invalid.",
      400,
      `${field}.equipmentId`,
    );
  }

  const condition = requiredText(
    item.condition,
    "Starea fizică a echipamentului este obligatorie.",
    `${field}.condition`,
  );

  // Validăm și normalizăm observațiile opționale.
  const notes = optionalText(
    item.notes,
    "Observațiile echipamentului sunt invalide.",
    `${field}.notes`,
  );

  return {
    equipmentId,
    condition,
    notes,
  };
}

// Validăm modul de alocare al echipamentului predat.
function validateHandoverItem(
  item: Record<string, unknown>,
  baseItem: CreateMovementItem,
  index: number,
): CreateHandoverMovementItem {
  const { assignmentMode } = item;

  // Acceptăm exclusiv modurile de alocare definite.
  if (assignmentMode !== "mobile" && assignmentMode !== "fixed") {
    throw new MovementError(
      "Selectează un mod de alocare valid.",
      400,
      `items.${index}.assignmentMode`,
    );
  }

  return {
    ...baseItem,
    assignmentMode,
  };
}

// Validăm proprietățile specifice echipamentelor returnate.
function validateReturnItem(
  item: Record<string, unknown>,
  baseItem: CreateMovementItem,
  index: number,
): CreateReturnMovementItem {
  const field = `items.${index}`;

  if (item.returnStatus === "Defect") {
    const defectReason = requiredText(
      item.defectReason,
      "Specifică motivul defectului.",
      `${field}.defectReason`,
    );

    return {
      ...baseItem,
      returnStatus: "Defect",
      defectReason,
    };
  }

  if (item.returnStatus === "Disponibil") {
    if (item.defectReason !== undefined) {
      throw new MovementError(
        "Motivul defectului este permis doar pentru echipamentele defecte.",
        400,
        `${field}.defectReason`,
      );
    }

    return {
      ...baseItem,
      returnStatus: "Disponibil",
    };
  }

  throw new MovementError(
    "Selectează un status valid pentru retur.",
    400,
    `${field}.returnStatus`,
  );
}

// Păstrăm tipul rezultatului în funcție de tipul mișcării.
export function validateMovementItems(
  type: "handover",
  items: unknown,
): CreateHandoverMovementItem[];

export function validateMovementItems(
  type: "return",
  items: unknown,
): CreateReturnMovementItem[];

export function validateMovementItems(
  type: MovementType,
  items: unknown,
): CreateMovementItem[];

// Validăm lista completă de echipamente din procesul-verbal.
export function validateMovementItems(
  type: MovementType,
  items: unknown,
): CreateMovementItem[] {
  if (!Array.isArray(items) || items.length === 0) {
    throw new MovementError("Adaugă cel puțin un echipament.", 400, "items");
  }

  const equipmentIds = new Set<string>();

  return items.map((item: unknown, index: number) => {
    const field = `items.${index}`;

    if (!isRecord(item)) {
      throw new MovementError(
        "Datele echipamentului sunt invalide.",
        400,
        field,
      );
    }

    const baseItem = validateBaseItem(item, index);

    // Prevenim includerea aceluiași echipament de mai multe ori.
    if (equipmentIds.has(baseItem.equipmentId)) {
      throw new MovementError(
        "Același echipament nu poate fi adăugat de mai multe ori.",
        400,
        `${field}.equipmentId`,
      );
    }

    equipmentIds.add(baseItem.equipmentId);

    // Modul de alocare poate fi transmis explicit doar la predare.
    if (type !== "handover" && item.assignmentMode !== undefined) {
      throw new MovementError(
        "Modul de alocare poate fi stabilit doar la predare.",
        400,
        `${field}.assignmentMode`,
      );
    }

    // Aplicăm regulile specifice returului.
    if (type === "return") {
      return validateReturnItem(item, baseItem, index);
    }

    // Celelalte tipuri de mișcare nu acceptă date de retur.
    if (item.returnStatus !== undefined || item.defectReason !== undefined) {
      throw new MovementError(
        "Datele de retur sunt permise exclusiv la retur.",
        400,
        field,
      );
    }

    // Aplicăm regulile specifice predării.
    if (type === "handover") {
      return validateHandoverItem(item, baseItem, index);
    }

    // Transferurile folosesc proprietățile comune.
    return baseItem;
  });
}
