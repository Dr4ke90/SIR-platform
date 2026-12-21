import { inStock } from "./custodyRules";
import type { EquipmentType } from "@/features/equipment/types/equipment.type";

// Alocarea și istoricul inițial provin numai din operația de recepție.
export function received(
  item: EquipmentType,
  room: string,
  actor: string,
  documentId?: string,
) {
  return {
    ...item,
    ...inStock(room, false),
    createdBy: actor,
    updatedBy: null,
    pvRef: [],
    logs: [],
    stockHistory: [
      {
        at: new Date(),
        actor,
        action: "Recepție",
        to: "Disponibil",
        stockroomId: room,
        documentId,
      },
    ],
  } as unknown as EquipmentType;
}
export function technicalFields(input: Record<string, unknown>) {
  const keys = [
    "model",
    "series",
    "config",
    "price",
    "notes",
    "imei",
    "simSn",
    "simNo",
    "refInvoice",
  ];
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) =>
        keys.includes(key) &&
        (typeof value === "string" ||
          typeof value === "number" ||
          value === null),
    ),
  );
}
