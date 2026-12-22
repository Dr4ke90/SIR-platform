import type { PipelineStage } from "mongoose";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

// Determinăm denumirea sursei sau destinației
// în funcție de tipul procesului-verbal.
function buildPartyNameProjection(party: "source" | "destination") {
  const snapshot = `$${party}.snapshot`;

  return {
    $ifNull: [
      {
        $switch: {
          branches: [
            // Transfer între locații.
            {
              case: { $eq: ["$type", "locationTransfer"] },
              then: `${snapshot}.locationName`,
            },

            // Transfer între proiecte.
            {
              case: { $eq: ["$type", "projectTransfer"] },
              then: `${snapshot}.projectName`,
            },

            // Participanții reprezentați de o gestiune.
            {
              case: { $eq: [`$${party}.kind`, "stockroom"] },
              then: `${snapshot}.stockroomName`,
            },

            // Participanții reprezentați de un angajat.
            {
              case: { $eq: [`$${party}.kind`, "employee"] },
              then: `${snapshot}.employeeName`,
            },
          ],

          // Valoare implicită pentru documentele incomplete.
          default: "—",
        },
      },
      "—",
    ],
  };
}

// Definim proprietățile returnate pentru tabelul principal.
const movementListFields = {
  id: 1,
  type: 1,
  date: 1,
  createdBy: 1,
  createdByName: 1,
  createdAt: 1,

  // Calculăm denumirile participanților din snapshot-uri.
  sourceName: buildPartyNameProjection("source"),
  destinationName: buildPartyNameProjection("destination"),

  // Calculăm numărul echipamentelor fără să returnăm lista.
  itemCount: {
    $size: {
      $ifNull: ["$items", []],
    },
  },
} satisfies Record<keyof MovementListItem, unknown>;

// Construim etapa de proiecție utilizată în agregarea MongoDB.
export const movementListProjection: PipelineStage.Project = {
  $project: {
    _id: 0,
    ...movementListFields,
  },
};
