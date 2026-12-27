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

import type { QueryFilter } from "mongoose";

import { equipmentListProjection } from "@/features/equipment/server/projections/equipmentListProjection";

import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";

import type { SortParams } from "@/shared/types/pagination.type";

import type {
  EquipmentDirectSortField,
  EquipmentComputedSortField,
} from "@/features/equipment/types/equipmentSort.type";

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
  sorting: SortParams<
    EquipmentDirectSortField | EquipmentComputedSortField
  > = {},
): Promise<EquipmentListRecord[]> {
  // Prevenim interogările cu parametri de paginare invalizi.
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

  // Extragem criteriile de sortare.
  const { sortBy, sortDirection } = sorting;

  // Utilizăm aceleași reguli de comparare pentru ambele strategii.
  const collation = {
    locale: "en",
    numericOrdering: true,
  };

  // ============================================================
  // SORTARE CALCULATĂ
  // ============================================================

  // Statusul și modul de alocare necesită calcularea
  // priorității înainte de aplicarea paginării.
  if (sortBy === "stockStatus" || sortBy === "assignmentMode") {
    const pipeline = buildEquipmentComputedSortPipeline(
      filter,
      skip,
      pageSize,
      sortBy,
      sortDirection,
    );

    return EquipmentModel.aggregate<EquipmentListRecord>(pipeline)
      .collation(collation)
      .exec();
  }

  // ============================================================
  // SORTARE DIRECTĂ
  // ============================================================

  // Păstrăm interogarea simplă pentru proprietățile persistente.
  const sort = buildEquipmentDirectSort(sortBy, sortDirection);

  return EquipmentModel.find(filter, equipmentListProjection)
    .collation(collation)
    .sort(sort)
    .skip(skip)
    .limit(pageSize)
    .lean<EquipmentListRecord[]>()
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
