import { inStock } from "./custodyRules";
import type { EquipmentType } from "@/features/equipment/types/equipment.type";
import type { Stockroom } from "@/features/stockrooms/types/stockroom.type";
import { resolveOwnerDepartment } from "@/features/equipment/utils/resolveOwnerDepartment";

// Pregătim echipamentul pentru recepția inițială.
// Gestiunea și departamentul proprietar sunt stabilite pe server.
export function received(
  item: EquipmentType,
  room: Pick<Stockroom, "id" | "departmentId">,
  actor: string,
  documentId?: string,
) {
  // Stabilim proprietarul exclusiv din gestiunea autorizată.
  // Ignorăm orice proprietar transmis de client la recepție.
  const ownerDepartmentId = resolveOwnerDepartment(room);

  return {
    ...item,

    // Inițializăm custodia și statusul echipamentului.
    ...inStock(room.id, false),

    // Departamentul proprietar provine exclusiv din gestiunea autorizată.
    ownerDepartmentId,

    // Echipamentul nu este încă atribuit unui departament utilizator.
    departmentId: null,

    // Inițializăm informațiile despre operator.
    createdBy: actor,
    updatedBy: null,

    // Eliminăm eventualele referințe transmise de client.
    pvRef: [],
    logs: [],

    // Înregistrăm recepția inițială în istoricul operațional.
    stockHistory: [
      {
        at: new Date(),
        actor,
        action: "Recepție",
        to: "Disponibil",

        // Memorăm proprietarul inițial al echipamentului.
        ownerDepartmentId,

        // Gestiunea în care a fost recepționat echipamentul.
        stockroomId: room.id,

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
