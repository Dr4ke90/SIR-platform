import discriminatorsMap from "@/features/equipment/server/registries/discriminatorsMap";
import EquipmentModel from "@/features/equipment/server/models/equipmentBaseSchema";
import { ClientSession } from "mongoose";
import type {
  EquipmentType,
  StoredEquipment,
} from "@/features/equipment/types/equipment.type";
import {
  DEFAULT_PAGE,
  MAX_PAGE_SIZE,
} from "@/shared/constants/pagination.constants";
import type { EquipmentLossRecord } from "@/features/equipment/types/equipmentAssignment.type";
import type { QueryFilter } from "mongoose";

import { equipmentListProjection } from "@/features/equipment/server/projections/equipmentListProjection";

import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";

import type { SortParams } from "@/shared/types/pagination.type";

import type {
  EquipmentDirectSortField,
  EquipmentComputedSortField,
  EquipmentRelationalSortField,
} from "@/features/equipment/types/equipmentSort.type";
import type { EquipmentStatisticsRecord } from "@/features/equipment/types/equipmentStatistics.type";

import { buildEquipmentStatisticsPipeline } from "@/features/equipment/server/pipelines/buildEquipmentStatisticsPipeline";
import type { EquipmentSortField } from "@/features/equipment/types/equipmentQuery.type";
import { EQUIPMENT_SORT_STRATEGIES } from "@/features/equipment/constants/equipmentSort.constants";

import { EQUIPMENT_PAGINATION_CONFIG } from "@/features/equipment/constants/equipmentQuery.constants";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { buildEquipmentRelationalSortPipeline } from "@/features/equipment/server/pipelines/buildEquipmentRelationalSortPipeline";
import { buildEquipmentComputedSortPipeline } from "@/features/equipment/server/pipelines/buildEquipmentComputedSortPipeline";
import { buildEquipmentDirectSort } from "@/features/equipment/server/sorting/buildEquipmentDirectSort";

// Citim echipamentele în reprezentarea internă.
export async function getAllEquipment() {
  return EquipmentModel.find({}).lean<StoredEquipment[]>();
}

// Citim o singură pagină de echipamente folosind strategia
// de sortare corespunzătoare proprietății solicitate.
export async function getEquipmentList(
  filter: QueryFilter<StoredEquipment>,
  page: number,
  pageSize: number,
  sorting: SortParams<EquipmentSortField> = {},
): Promise<EquipmentListRecord[]> {
  // ============================================================
  // VALIDAREA PAGINĂRII
  // ============================================================

  if (!Number.isSafeInteger(page) || page < DEFAULT_PAGE) {
    throw new Error("Numărul paginii este invalid.");
  }

  if (
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_PAGE_SIZE
  ) {
    throw new Error("Dimensiunea paginii este invalidă.");
  }

  // Calculăm numărul înregistrărilor care trebuie omise.
  const skip = (page - 1) * pageSize;

  if (!Number.isSafeInteger(skip)) {
    throw new Error("Parametrii de paginare sunt invalizi.");
  }

  // ============================================================
  // DETERMINAREA STRATEGIEI DE SORTARE
  // ============================================================

  const {
    sortBy = EQUIPMENT_PAGINATION_CONFIG.defaultSortField,
    sortDirection = EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection,
  } = sorting;

  // Acceptăm exclusiv proprietățile configurate.
  if (!Object.hasOwn(EQUIPMENT_SORT_STRATEGIES, sortBy)) {
    throw new EquipmentQueryError(
      "Câmpul de sortare este invalid.",
      400,
      "sortBy",
    );
  }

  const strategy = EQUIPMENT_SORT_STRATEGIES[sortBy];

  // Păstrăm aceleași reguli de comparare pentru toate strategiile.
  const collation = {
    locale: "en",
    numericOrdering: true,
  };

  // ============================================================
  // SORTARE DIRECTĂ
  // ============================================================

  if (strategy === "direct") {
    const sort = buildEquipmentDirectSort(
      sortBy as EquipmentDirectSortField,
      sortDirection,
    );

    return EquipmentModel.find(filter, equipmentListProjection)
      .collation(collation)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean<EquipmentListRecord[]>()
      .exec();
  }

  // ============================================================
  // SORTARE CALCULATĂ ȘI RELAȚIONALĂ
  // ============================================================

  // Construim exclusiv pipeline-ul necesar sortării solicitate.
  const pipeline =
    strategy === "computed"
      ? buildEquipmentComputedSortPipeline(
          filter,
          skip,
          pageSize,
          sortBy as EquipmentComputedSortField,
          sortDirection,
        )
      : buildEquipmentRelationalSortPipeline(
          filter,
          skip,
          pageSize,
          sortBy as EquipmentRelationalSortField,
          sortDirection,
        );

  // Executăm agregarea cu regulile comune de comparare.
  return EquipmentModel.aggregate<EquipmentListRecord>(pipeline)
    .collation(collation)
    .exec();
}

// Determinăm numărul total de echipamente care respectă
// aceleași filtre utilizate pentru încărcarea listei.
export async function countEquipment(
  filter: QueryFilter<StoredEquipment>,
): Promise<number> {
  return EquipmentModel.countDocuments(filter)
    .collation({ locale: "en", numericOrdering: true })
    .exec();
}

// Calculăm distribuția echipamentelor după grup și status
// printr-o singură agregare MongoDB.
export async function getEquipmentStatistics(
  filter: QueryFilter<StoredEquipment>,
): Promise<EquipmentStatisticsRecord[]> {
  const pipeline = buildEquipmentStatisticsPipeline(filter);

  return EquipmentModel.aggregate<EquipmentStatisticsRecord>(pipeline).exec();
}

// Încărcăm exclusiv istoricul minimal necesar determinării
// statusului anterior pierderii pentru echipamentele solicitate.
export async function getEquipmentLossHistory(
  ids: readonly string[],
): Promise<EquipmentLossRecord[]> {
  // Evităm interogarea pentru o selecție goală.
  if (ids.length === 0) {
    return [];
  }

  return EquipmentModel.find(
    {
      // Verificăm suplimentar că echipamentele sunt încă pierdute.
      id: { $in: ids },
      stockStatus: "Pierdut",
    },
    {
      // Identificarea echipamentului.
      _id: 0,
      id: 1,
      stockStatus: 1,

      // Citim exclusiv proprietățile necesare recuperării.
      "stockHistory.action": 1,
      "stockHistory.from": 1,
      "stockHistory.to": 1,
    },
  )
    .lean<EquipmentLossRecord[]>()
    .exec();
}

// Citim un echipament individual, inclusiv istoricul persistent.
export async function getEquipmentById(id: string, session?: ClientSession) {
  return EquipmentModel.findOne({ id })
    .session(session ?? null)
    .lean<StoredEquipment | null>();
}

// Actualizează proprietățile echipamentului în cadrul
// aceleiași tranzacții în care se va salva istoricul.
export async function updateEquipmentInTransaction(
  id: string,
  type: string,
  data: Partial<StoredEquipment>,
  session: ClientSession,
) {
  // Selectăm modelul corespunzător tipului de echipament.
  const Model = discriminatorsMap[type] ?? EquipmentModel;

  return Model.findOneAndUpdate(
    { id, type },
    {
      $set: data,
    },
    {
      session,
      returnDocument: "after",
      runValidators: true,
    },
  ).lean<StoredEquipment | null>();
}

export async function createEquipment(
  data: EquipmentType,
  session?: ClientSession,
) {
  const type = data.type;
  const Model = discriminatorsMap[type];

  if (Model) {
    const [createdEquipment] = await Model.create([data], { session });
    return createdEquipment;
  } else {
    const [createdEquipment] = await EquipmentModel.create([data], { session });
    return createdEquipment;
  }
}

export async function updateEquipmentById(id: string, data: any) {
  return await EquipmentModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}

export async function updateEquipmentDataInTransaction(
  employeeId: string,
  projectId: string,
  pvId: string,
  eqList: string[],
  session: ClientSession,
) {
  return await EquipmentModel.updateMany(
    { id: { $in: eqList } },
    {
      $set: {
        custodianId: employeeId,
        projectId: projectId,
      },
      $push: { pvRef: pvId },
    },
    { session },
  );
}
