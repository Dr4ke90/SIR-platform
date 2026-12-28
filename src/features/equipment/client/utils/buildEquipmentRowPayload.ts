import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Proprietățile care pot fi editate direct în tabel.
type EditableEquipmentFields = Pick<EquipmentType, "model" | "series">;

// Construim exclusiv modificările permise pentru editarea inline.
// Funcția acceptă atât documente complete, cât și articole paginate.
export function buildEquipmentRowPayload(
  original: EditableEquipmentFields,
  values: Record<string, unknown>,
): Partial<EditableEquipmentFields> {
  const payload: Partial<EditableEquipmentFields> = {};

  // Comparăm exclusiv proprietățile editabile.
  for (const key of ["model", "series"] as const) {
    const value = values[key];

    // Ignorăm proprietățile care nu au fost transmise.
    if (value === undefined) {
      continue;
    }

    // Acceptăm exclusiv valori textuale.
    if (typeof value !== "string") {
      throw new Error("Valoare invalidă.");
    }

    // Transmitem numai proprietățile modificate efectiv.
    if (value !== original[key]) {
      payload[key] = value;
    }
  }
  return payload;
}
