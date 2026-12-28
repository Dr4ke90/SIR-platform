import type { PipelineStage, QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import { buildEquipmentGroupExpression } from "@/features/equipment/server/expressions/buildEquipmentGroupExpression";

import { buildEquipmentStatusExpression } from "@/features/equipment/server/expressions/buildEquipmentStatusExpression";

/**
 * Construiește pipeline-ul MongoDB pentru calcularea
 * statisticilor inventarului într-o singură agregare.
 *
 * Statisticile sunt independente de paginare și sortare.
 */
export function buildEquipmentStatisticsPipeline(
  filter: QueryFilter<StoredEquipment>,
): PipelineStage[] {
  // Construim expresiile utilizate pentru clasificarea
  // echipamentelor după grup și status operațional.
  const groupExpression = buildEquipmentGroupExpression();

  const statusExpression = buildEquipmentStatusExpression();

  return [
    // ========================================================
    // FILTRAREA ECHIPAMENTELOR AUTORIZATE
    // ========================================================

    {
      $match: filter,
    },

    // ========================================================
    // CALCULAREA STATISTICILOR
    // ========================================================

    {
      $group: {
        // Grupăm echipamentele după combinația dintre
        // categoria afișată și statusul operațional.
        _id: {
          group: groupExpression,
          status: statusExpression,
        },

        // Numărăm echipamentele fiecărei combinații.
        count: {
          $sum: 1,
        },
      },
    },

    // ========================================================
    // FORMATAREA REZULTATELOR
    // ========================================================

    {
      $project: {
        _id: 0,

        group: "$_id.group",
        status: "$_id.status",

        count: 1,
      },
    },
  ];
}
