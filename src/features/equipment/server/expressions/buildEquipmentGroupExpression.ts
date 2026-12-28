import { EQUIPMENT_GROUPS } from "@/features/equipment/constants/equipmentFilters";

/**
 * Construiește expresia MongoDB pentru determinarea
 * grupului utilizat în filtrele rapide ale inventarului.
 *
 * Respectăm prioritatea de clasificare din device().
 */
export function buildEquipmentGroupExpression() {
  // Identificăm grupurile dispozitivelor mobile.
  const phoneGroup = EQUIPMENT_GROUPS.find(
    (group) => group.resource === "phones",
  );

  const tabletGroup = EQUIPMENT_GROUPS.find(
    (group) => group.resource === "tablets",
  );

  // Verificăm configurația obligatorie a dispozitivelor.
  if (!phoneGroup || !tabletGroup) {
    throw new Error("Configurația grupurilor de dispozitive este incompletă.");
  }

  // Generăm automat regulile pentru categoriile generale.
  const categoryBranches = EQUIPMENT_GROUPS.flatMap((group) => {
    if (!("category" in group)) {
      return [];
    }

    return [
      {
        case: {
          $eq: ["$category", group.category],
        },
        then: group.value,
      },
    ];
  });

  return {
    $switch: {
      branches: [
        // Telefoanele au prioritate în clasificare.
        {
          case: {
            $or: [
              { $eq: ["$type", "Telefon"] },
              { $eq: ["$category", "Telefoane"] },
              {
                $regexMatch: {
                  input: { $ifNull: ["$id", ""] },
                  regex: "^CTM",
                },
              },
            ],
          },
          then: phoneGroup.value,
        },

        // Identificăm tabletele inclusiv după prefixul istoric.
        {
          case: {
            $or: [
              { $eq: ["$type", "Tableta"] },
              { $eq: ["$category", "Tablete"] },
              {
                $regexMatch: {
                  input: { $ifNull: ["$id", ""] },
                  regex: "^CTB",
                },
              },
            ],
          },
          then: tabletGroup.value,
        },

        // Aplicăm regulile categoriilor generale.
        ...categoryBranches,
      ],

      // Echipamentele fără categorie recunoscută
      // rămân incluse în statisticile generale.
      default: null,
    },
  };
}
