import type { PipelineStage, QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type {
  EquipmentComputedSortField,
  MongoSortDirection,
} from "@/features/equipment/types/equipmentSort.type";

import type { SortDirection } from "@/shared/types/pagination.type";

import { EQUIPMENT_PAGINATION_CONFIG } from "@/features/equipment/constants/equipmentQuery.constants";

import { EQUIPMENT_SORT_STRATEGIES } from "@/features/equipment/constants/equipmentSort.constants";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { equipmentListProjection } from "@/features/equipment/server/projections/equipmentListProjection";

import { buildEquipmentComputedSortExpression } from "@/features/equipment/server/expressions/buildEquipmentComputedSortExpression";

/**
 * Construiește pipeline-ul MongoDB pentru sortarea
 * proprietăților calculate ale echipamentelor.
 *
 * Parametrii skip și pageSize sunt validați în repository.
 */
export function buildEquipmentComputedSortPipeline(
  filter: QueryFilter<StoredEquipment>,
  skip: number,
  pageSize: number,
  sortBy: EquipmentComputedSortField,
  sortDirection: SortDirection = EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection,
): PipelineStage[] {
  // Acceptăm exclusiv proprietățile configurate
  // pentru sortarea calculată.
  if (
    !Object.hasOwn(EQUIPMENT_SORT_STRATEGIES, sortBy) ||
    EQUIPMENT_SORT_STRATEGIES[sortBy] !== "computed"
  ) {
    throw new EquipmentQueryError(
      "Câmpul nu permite sortarea calculată.",
      400,
      "sortBy",
    );
  }

  // Verificăm direcția de sortare.
  if (sortDirection !== "asc" && sortDirection !== "desc") {
    throw new EquipmentQueryError(
      "Direcția de sortare este invalidă.",
      400,
      "sortDirection",
    );
  }

  // Transformăm direcția în reprezentarea MongoDB.
  const direction: MongoSortDirection = sortDirection === "asc" ? 1 : -1;

  // Construim expresia care determină prioritatea fiecărui articol.
  const sortPriority = buildEquipmentComputedSortExpression(sortBy);

  return [
    // Aplicăm filtrele înaintea calculelor suplimentare.
    {
      $match: filter,
    },

    // Adăugăm temporar prioritatea de sortare.
    {
      $set: {
        __sortPriority: sortPriority,
      },
    },

    // Asigurăm o ordine stabilă inclusiv pentru
    // echipamentele care au aceeași prioritate.
    {
      $sort: {
        __sortPriority: direction,
        _id: direction,
      },
    },

    // Aplicăm paginarea după sortarea rezultatelor.
    {
      $skip: skip,
    },
    {
      $limit: pageSize,
    },

    // Eliminăm proprietățile interne și temporare
    // prin proiecția minimală existentă.
    {
      $project: equipmentListProjection,
    },
  ];
}
