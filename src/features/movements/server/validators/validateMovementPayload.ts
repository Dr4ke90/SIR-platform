import { MovementError } from "@/features/movements/server/errors/MovementError";

import { isMovementType } from "@/features/movements/utils/isMovementType";

import {
  isRecord,
  optionalText,
} from "@/features/movements/server/validators/validationHelpers";

import { validateMovementItems } from "@/features/movements/server/validators/validateMovementItems";

import { validateMovementParties } from "@/features/movements/server/validators/validateMovementParties";

import type { CreateMovementInput } from "@/features/movements/types/createMovement.type";

// Validăm și normalizăm datele primite pentru crearea
// unui proces-verbal de mișcare a echipamentelor.
export function validateMovementPayload(payload: unknown): CreateMovementInput {
  // Verificăm structura generală a cererii.
  if (!isRecord(payload)) {
    throw new MovementError("Datele procesului-verbal sunt invalide.", 400);
  }

  // Verificăm dacă tipul de mișcare este acceptat.
  if (!isMovementType(payload.type)) {
    throw new MovementError("Selectează un tip de mișcare valid.", 400, "type");
  }

  // Validăm sursa și destinația în funcție de tipul mișcării.
  const parties = validateMovementParties(
    payload.type,
    payload.source,
    payload.destination,
  );

  // Validăm observațiile generale ale procesului-verbal.
  const notes = optionalText(
    payload.notes,
    "Observațiile procesului-verbal sunt invalide.",
    "notes",
  );

  // Predările necesită un mod de alocare pentru fiecare echipament.
  if (parties.type === "handover") {
    return {
      ...parties,
      items: validateMovementItems(parties.type, payload.items),
      notes,
    };
  }

  // Retururile au proprietăți suplimentare pentru fiecare
  // echipament, inclusiv statusul și motivul defectului.
  if (parties.type === "return") {
    return {
      ...parties,
      items: validateMovementItems(parties.type, payload.items),
      notes,
    };
  }

  // Transferurile folosesc structura comună a echipamentelor.
  return {
    ...parties,
    items: validateMovementItems(parties.type, payload.items),
    notes,
  };
}
