import type { ClientSession } from "mongoose";
import Legacy from "@/infrastructure/database/legacyUnit.model";
import Model from "../models/stockroom.model";
import type { Stockroom, StockroomPlacement } from "../../types/stockroom.type";
import { findEntityIdsByName } from "@/shared/server/repositories/findEntityIdsByName";
import { findEntitiesByIds } from "@/shared/server/repositories/findEntitiesByIds";

const kind = "stockrooms";
const collation = { locale: "ro", strength: 2 };

export async function list(history = false) {
  const projection = history ? "-_id -__v -kind" : "-_id -__v -kind -history";
  const [current, previous] = await Promise.all([
    Model.find({}, projection).lean<Stockroom[]>(),
    Legacy.find({ kind }, projection).lean<Stockroom[]>(),
  ]);
  return [...current, ...previous].sort((a, b) =>
    a.name.localeCompare(b.name, "ro"),
  );
}

// Identificăm gestiunile după denumire în ambele colecții.
export function findStockroomIdsByName(name: string): Promise<string[]> {
  return findEntityIdsByName({
    name,
    model: Model,
    legacyModel: Legacy,
    kind,
  });
}

// Încărcăm gestiunile solicitate împreună cu informațiile
// minimale necesare determinării amplasării.
export function findStockroomsByIds(
  ids: readonly string[],
): Promise<StockroomPlacement[]> {
  return findEntitiesByIds<StockroomPlacement>({
    ids,
    model: Model,
    projection: {
      _id: 0,
      id: 1,
      name: 1,
      departmentId: 1,
      locationId: 1,
    },
    legacy: {
      model: Legacy,
      kind,
    },
  });
}

// Citim informațiile minimale necesare determinării
// departamentului și locației echipamentelor din gestiuni.
export async function getStockroomPlacements(): Promise<StockroomPlacement[]> {
  const projection = {
    _id: 0,
    id: 1,
    name: 1,
    departmentId: 1,
    locationId: 1,
  } as const;

  // Citim în paralel gestiunile actuale și cele istorice.
  const [current, previous] = await Promise.all([
    Model.find({}, projection).lean<StockroomPlacement[]>().exec(),

    Legacy.find({ kind }, projection).lean<StockroomPlacement[]>().exec(),
  ]);

  // Păstrăm ordinea utilizată de lista actuală a gestiunilor.
  return [...current, ...previous].sort((a, b) =>
    a.name.localeCompare(b.name, "ro"),
  );
}

export async function get(id: string, session?: ClientSession) {
  return (
    (await Model.findOne({ id })
      .session(session ?? null)
      .lean<Stockroom>()) ??
    Legacy.findOne({ id, kind })
      .session(session ?? null)
      .lean<Stockroom>()
  );
}

export async function save(
  name: string,
  id: string,
  create: boolean,
  extra: object = {},
) {
  const filter = { name, id: { $ne: id } };
  if (
    (await Legacy.exists({ kind, ...filter }).collation(collation)) ||
    (await Model.exists(filter).collation(collation))
  )
    return false;
  if (create) {
    await Model.create({ ...extra, id, name });
    return true;
  }
  const changed = await Model.updateOne({ id }, { $set: { name } });
  if (changed.matchedCount) return true;
  return !!(await Legacy.updateOne({ kind, id }, { $set: { name } }))
    .matchedCount;
}

// Blocăm aceeași înregistrare pe care lucrează schimbarea gestionarului.
export async function lockRoom(id: string, session: ClientSession) {
  const update = { $inc: { revision: 1 } };
  return (
    (await Model.findOneAndUpdate({ id }, update, {
      session,
    }).lean<Stockroom>()) ??
    Legacy.findOneAndUpdate({ kind, id }, update, { session }).lean<Stockroom>()
  );
}

export async function managerTaken(
  managerId: string,
  accountId: string,
  id: string,
) {
  const filter = { id: { $ne: id }, $or: [{ managerId }, { accountId }] };
  return !!(
    (await Legacy.exists({ kind, ...filter })) || (await Model.exists(filter))
  );
}

export async function changeManager(
  room: Stockroom,
  managerId: string,
  accountId: string,
  event: object,
) {
  const filter = {
    id: room.id,
    managerId: room.managerId,
    accountId: room.accountId,
  };
  const update = { $set: { managerId, accountId }, $push: { history: event } };
  const result = await Model.updateOne(filter, update);
  return result.matchedCount
    ? result
    : Legacy.updateOne({ kind, ...filter }, update);
}

// Actualizăm informațiile generale ale gestiunii,
// păstrând gestionarul, contul autorizat și istoricul existent.
export async function updateStockroomDetails(
  id: string,
  name: string,
  departmentId: string,
  locationId: string,
) {
  // Verificăm dacă denumirea este utilizată de altă gestiune.
  const filter = {
    name,
    id: { $ne: id },
  };

  const duplicate =
    (await Model.exists(filter).collation(collation)) ||
    (await Legacy.exists({ kind, ...filter }).collation(collation));

  if (duplicate) return false;

  // Actualizăm exclusiv proprietățile permise.
  const update = {
    $set: {
      name,
      departmentId,
      locationId,
    },
  };

  // Verificăm întâi colecția actuală.
  const result = await Model.updateOne({ id }, update, { runValidators: true });

  if (result.matchedCount) return true;

  // Păstrăm compatibilitatea cu gestiunile vechi.
  const legacyResult = await Legacy.updateOne({ kind, id }, update, {
    runValidators: true,
  });

  return legacyResult.matchedCount === 1;
}
