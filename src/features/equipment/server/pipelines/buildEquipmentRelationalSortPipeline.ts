import type { PipelineStage, QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type {
  EquipmentRelationalSortField,
  EquipmentRelationSortConfig,
  MongoSortDirection,
} from "@/features/equipment/types/equipmentSort.type";

import type { SortDirection } from "@/shared/types/pagination.type";

import { EQUIPMENT_PAGINATION_CONFIG } from "@/features/equipment/constants/equipmentQuery.constants";

import { EQUIPMENT_RELATIONAL_SORT_CONFIG } from "@/features/equipment/constants/equipmentSort.constants";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { equipmentListProjection } from "@/features/equipment/server/projections/equipmentListProjection";

import { buildEquipmentRelationLookup } from "@/features/equipment/server/pipelines/buildEquipmentRelationLookup";

/**
 * Construiește pipeline-ul MongoDB pentru sortarea
 * echipamentelor după denumirea entităților asociate.
 *
 * Parametrii skip și pageSize sunt validați în repository.
 */
export function buildEquipmentRelationalSortPipeline(
  filter: QueryFilter<StoredEquipment>,
  skip: number,
  pageSize: number,
  sortBy: EquipmentRelationalSortField,
  sortDirection: SortDirection = EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection,
): PipelineStage[] {
  // Acceptăm exclusiv relațiile configurate.
  if (!Object.hasOwn(EQUIPMENT_RELATIONAL_SORT_CONFIG, sortBy)) {
    throw new EquipmentQueryError(
      "Câmpul nu permite sortarea relațională.",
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

  // Obținem configurația relației solicitate.
  const config: EquipmentRelationSortConfig =
    EQUIPMENT_RELATIONAL_SORT_CONFIG[sortBy];

  // Aplicăm filtrele și permisiunile înaintea relațiilor.
  const pipeline: PipelineStage[] = [
    {
      $match: filter,
    },
  ];

  // Identificatorul implicit provine direct din echipament.
  let localField: string = config.localField;

  // ============================================================
  // DETERMINAREA AMPLASĂRII DIN GESTIUNE
  // ============================================================

  if (config.placementField) {
    // Încărcăm gestiunea exclusiv pentru coloanele care
    // necesită departamentul sau locația acesteia.
    pipeline.push(
      ...buildEquipmentRelationLookup(
        "stockroom",
        "stockroomId",
        "__sortStockroom",
      ),
    );

    // Acordăm prioritate amplasării din gestiune.
    // În lipsa acesteia utilizăm datele echipamentului.
    pipeline.push({
      $set: {
        __sortRelationId: {
          $ifNull: [
            `$__sortStockroom.${config.placementField}`,
            `$${config.localField}`,
          ],
        },
      },
    });

    localField = "__sortRelationId";

    // Gestiunea nu mai este necesară după rezolvarea ID-ului.
    pipeline.push({
      $unset: "__sortStockroom",
    });
  }

  // ============================================================
  // COMPATIBILITATE CU ECHIPAMENTELE ISTORICE
  // ============================================================

  if (config.excludeReserve) {
    // Responsabilul fictiv E0000 nu reprezintă un angajat real.
    // Ignorăm și proiectul asociat rezervelor istorice.
    pipeline.push({
      $set: {
        __sortRelationId: {
          $cond: [{ $eq: ["$custodianId", "E0000"] }, null, `$${localField}`],
        },
      },
    });

    localField = "__sortRelationId";
  }

  // ============================================================
  // ÎNCĂRCAREA RELAȚIEI SOLICITATE
  // ============================================================

  pipeline.push(
    ...buildEquipmentRelationLookup(
      config.relation,
      localField,
      "__sortRelation",
    ),
  );

  // Extragem denumirea utilizată pentru sortare.
  // Relațiile inexistente primesc o valoare textuală goală.
  pipeline.push({
    $set: {
      __sortName: {
        $ifNull: ["$__sortRelation.name", ""],
      },
    },
  });

  // Eliminăm proprietățile temporare care nu mai sunt necesare.
  pipeline.push({
    $unset: ["__sortRelation", "__sortRelationId"],
  });

  // ============================================================
  // SORTARE ȘI PAGINARE
  // ============================================================

  pipeline.push(
    {
      // Departajăm denumirile identice prin identificatorul intern.
      $sort: {
        __sortName: direction,
        _id: direction,
      },
    },
    {
      $skip: skip,
    },
    {
      $limit: pageSize,
    },
    {
      // Returnăm exclusiv proprietățile necesare inventarului.
      $project: equipmentListProjection,
    },
  );

  return pipeline;
}
