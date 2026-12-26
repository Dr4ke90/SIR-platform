import { formatChangeLogValue } from "@/features/logs/client/utils/formatChangeLogValue";

// Dicționarele utilizate pentru identificarea entităților asociate.
export interface EquipmentLogReferences {
  employees: ReadonlyMap<string, string>;
  projects: ReadonlyMap<string, string>;
  departments: ReadonlyMap<string, string>;
  locations: ReadonlyMap<string, string>;
  stockrooms: ReadonlyMap<string, string>;
}

// Configurăm formatarea valorilor monetare în lei.
const priceFormatter = new Intl.NumberFormat("ro-RO", {
  style: "currency",
  currency: "RON",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Identificăm denumirea unei entități după ID.
// Dacă referința nu mai există, păstrăm identificatorul.
function resolveReference(
  value: unknown,
  references: ReadonlyMap<string, string>,
): string {
  if (typeof value !== "string" || !value.trim()) {
    return formatChangeLogValue(value);
  }

  return references.get(value) ?? value;
}

// Formatăm valorile proprietăților specifice echipamentelor.
export function formatEquipmentChangeLogValue(
  field: string,
  value: unknown,
  references: EquipmentLogReferences,
): string {
  switch (field) {
    // Informații financiare.
    case "price":
      return typeof value === "number" && Number.isFinite(value)
        ? priceFormatter.format(value)
        : formatChangeLogValue(value);

    // Responsabilul echipamentului.
    case "custodianId":
      return resolveReference(value, references.employees);

    // Proiectul asociat.
    case "projectId":
      return resolveReference(value, references.projects);

    // Identificăm denumirea departamentului proprietar
    // sau a departamentului utilizator.
    case "ownerDepartmentId":
    case "departmentId":
      return resolveReference(value, references.departments);

    // Locația echipamentului.
    case "locationId":
      return resolveReference(value, references.locations);

    // Gestiunea curentă și gestiunea de origine.
    case "stockroomId":
    case "originRoomId":
      return resolveReference(value, references.stockrooms);

    // Restul proprietăților folosesc formatarea generală.
    default:
      return formatChangeLogValue(value);
  }
}
