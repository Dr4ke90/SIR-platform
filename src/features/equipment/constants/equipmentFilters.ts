import { can, device, type Access } from "@/features/permissions/policy";
import type { EquipmentType } from "../types/equipment.type";

import { EQUIPMENT_CATEGORIES as categories } from "./equipmentCategorys";

export const EQUIPMENT_GROUPS = [
  {
    value: "sisteme",
    label: "Sisteme",
    category: categories.SYSTEMS_IT,
    resource: "equipment",
  },
  {
    value: "periferice",
    label: "Periferice",
    category: categories.PERIPHERALS,
    resource: "equipment",
  },
  {
    value: "componente",
    label: "Componente",
    category: categories.COMPONENTS,
    resource: "equipment",
  },
  {
    value: "accesorii",
    label: "Accesorii",
    category: categories.ACCESSORIES,
    resource: "equipment",
  },
  {
    value: "retea",
    label: "Rețea",
    category: categories.NETWORKING,
    resource: "equipment",
  },
  { value: "tablete", label: "Tablete", resource: "tablets" },
  { value: "telefoane", label: "Telefoane", resource: "phones" },
] as const;

// Grupurile disponibile pentru filtrarea rapidă a inventarului.
export type EquipmentGroup = (typeof EQUIPMENT_GROUPS)[number];

// Identificatorii grupurilor utilizați în URL și statistici.
export type EquipmentGroupValue = EquipmentGroup["value"];
type Item = Pick<EquipmentType, "id" | "type" | "category">;

// Clasificarea dispozitivelor folosește aceeași regulă ca API-ul.
export function matchesGroup(item: Item, group: EquipmentGroup) {
  return (
    device(item) === group.resource &&
    (!("category" in group) || item.category === group.category)
  );
}

export function equipmentFilters(user: Access | null, category: string | null) {
  const available = EQUIPMENT_GROUPS.filter((group) =>
    can(user, group.resource),
  );
  const selected =
    available.length === 1
      ? available[0]
      : available.find((group) => group.value === category);
  return { available, selected };
}
