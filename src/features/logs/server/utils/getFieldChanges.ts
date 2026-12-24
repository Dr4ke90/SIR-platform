import { isDeepStrictEqual } from "node:util";

import type { FieldChange } from "@/features/logs/types/changeLog.type";

// Proprietățile interne care nu trebuie înregistrate în logs.
const EXCLUDED_FIELDS = new Set([
  "_id",
  "__v",
  "id",
  "createdAt",
  "createdBy",
  "updatedAt",
  "updatedBy",
  "logs",
  "stockHistory",
  "pvRef",
]);

// Compară proprietățile actualizate cu valorile originale
// și returnează exclusiv modificările efective.
export function getFieldChanges<T extends object>(
  original: T,
  updated: Partial<T>,
  trackedFields: readonly (keyof T & string)[],
): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const field of trackedFields) {
    // Ignorăm proprietățile interne.
    if (EXCLUDED_FIELDS.has(field)) continue;

    // Ignorăm proprietățile care nu fac parte din actualizare.
    if (!Object.hasOwn(updated, field)) continue;

    // Normalizăm proprietățile absente din documentele istorice.
    // Un câmp inexistent și o valoare null reprezintă aceeași
    // lipsă de informație în istoricul modificărilor.
    const oldValue = original[field] ?? null;
    const newValue = updated[field];

    // Valorile undefined nu reprezintă o actualizare explicită.
    if (newValue === undefined) continue;

    // Evităm înregistrarea valorilor identice.
    if (isDeepStrictEqual(oldValue, newValue)) continue;

    changes.push({
      field,
      oldValue,
      newValue,
    });
  }

  return changes;
}
