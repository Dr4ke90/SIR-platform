import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

// Construim filtrul pentru modul de alocare al echipamentelor.
// Respectăm regulile de afișare utilizate în interfața inventarului.
export function buildEquipmentAssignmentFilter(
  assignmentMode?: EquipmentFilters["assignmentMode"],
): QueryFilter<StoredEquipment> {
  // În lipsa filtrului nu aplicăm restricții.
  if (!assignmentMode) {
    return {};
  }

  // Modurile de alocare salvate explicit se filtrează direct.
  if (assignmentMode === "mobile" || assignmentMode === "fixed") {
    return {
      assignmentMode,
    };
  }

  // Identificăm echipamentele pentru care interfața trebuie
  // să afișeze un mod de alocare.
  const assignedEquipment: QueryFilter<StoredEquipment> = {
    // Echipamentul are un responsabil real.
    custodianId: {
      $type: "string",
      $nin: ["", "E0000"],
    },

    // Echipamentul nu se află într-o gestiune curentă.
    $or: [{ stockroomId: null }, { stockroomId: "" }],

    // Includem echipamentele atribuite, pierdute și istorice
    // care nu au încă un status salvat explicit.
    $and: [
      {
        $or: [
          { stockStatus: "Atribuit" },
          { stockStatus: "Pierdut" },
          { stockStatus: null },
        ],
      },
    ],
  };

  // Echipamentul necesită un mod de alocare,
  // dar acesta nu a fost stabilit încă.
  if (assignmentMode === "unspecified") {
    return {
      assignmentMode: null,
      ...assignedEquipment,
    };
  }

  // Echipamentul nu are un mod de alocare și nici
  // nu îndeplinește condițiile pentru afișarea acestuia.
  return {
    assignmentMode: null,
    $nor: [assignedEquipment],
  };
}
