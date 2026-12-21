import type { ClientSession } from "mongoose";

import ChangeLogModel from "@/features/logs/server/models/changeLog.model";

import type {
  ChangeLog,
  ChangeLogEntity,
} from "@/features/logs/types/changeLog.type";

// Salvează o înregistrare în istoricul modificărilor.
export async function createChangeLog(data: ChangeLog, session: ClientSession) {
  const [createdLog] = await ChangeLogModel.create([data], { session });

  return createdLog;
}

// Salvează mai multe loguri în cadrul aceleiași tranzacții.
export async function createManyChangeLogs(
  data: ChangeLog[],
  session: ClientSession,
) {
  if (data.length === 0) return [];

  return ChangeLogModel.insertMany(data, {
    session,
    ordered: true,
  });
}

// Returnează istoricul unei entități, cu paginare.
// Cele mai recente modificări sunt afișate primele.
export async function getChangeLogsByEntity(
  entityType: ChangeLogEntity,
  entityId: string,
  page: number,
  pageSize: number,
) {
  const skip = (page - 1) * pageSize;

  return ChangeLogModel.find({
    entityType,
    entityId,
  })
    .select("-_id")
    .sort({ modifiedAt: -1, _id: -1 })
    .skip(skip)
    .limit(pageSize)
    .lean();
}

// Returnează numărul total de loguri pentru entitatea selectată.
export async function countChangeLogsByEntity(
  entityType: ChangeLogEntity,
  entityId: string,
) {
  return ChangeLogModel.countDocuments({
    entityType,
    entityId,
  });
}
