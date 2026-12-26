import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { EquipmentStatusFilter } from "@/features/equipment/types/equipmentQuery.type";

// Construim filtrul MongoDB pentru statusul operațional.
// Păstrăm compatibilitatea cu echipamentele istorice
// care nu au proprietatea stockStatus.
export function buildEquipmentStatusFilter(
  status?: EquipmentStatusFilter,
): QueryFilter<StoredEquipment> {
  // În lipsa statusului nu aplicăm restricții.
  if (!status) {
    return {};
  }

  // Echipamentele atribuite includ și articolele istorice
  // care au un responsabil real, dar nu au status explicit.
  if (status === "Atribuit") {
    return {
      $or: [
        {
          stockStatus: "Atribuit",
        },
        {
          stockStatus: null,
          custodianId: {
            $type: "string",
            $nin: ["", "E0000"],
          },
        },
      ],
    };
  }

  // Echipamentele neclasificate nu au status explicit
  // și nu se află în custodia unui angajat real.
  if (status === "Neclasificat") {
    return {
      stockStatus: null,
      $or: [
        { custodianId: null },
        { custodianId: "" },
        { custodianId: "E0000" },
      ],
    };
  }

  // Celelalte statusuri sunt salvate explicit în MongoDB.
  return {
    stockStatus: status,
  };
}
