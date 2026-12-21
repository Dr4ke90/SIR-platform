import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Tabelul permite editarea acestor două câmpuri. Serverul verifică
// diferențele față de documentul actual și înregistrează istoricul.
export function buildEquipmentRowPayload(
  original: EquipmentType,
  values: Record<string, unknown>,
): Partial<EquipmentType> {
  const payload: Partial<EquipmentType> = {};
  for (const key of ["model", "series"] as const) {
    const value = values[key];
    if (value === undefined) continue;
    if (typeof value !== "string") throw new Error("Valoare invalidă.");
    if (value !== original[key]) payload[key] = value;
  }
  return payload;
}
