import type { ClientSession } from "mongoose";
import Legacy from "@/infrastructure/database/legacyUnit.model";
import Model from "../models/stockroom.model";
import type { Stockroom } from "../../types/stockroom.type";

const kind = "stockrooms";
const collation = { locale: "ro", strength: 2 };

export async function list(history = false) {
  const projection = history ? "-_id -__v -kind" : "-_id -__v -kind -history";
  const [current, previous] = await Promise.all([
    Model.find({}, projection).lean<Stockroom[]>(),
    Legacy.find({ kind }, projection).lean<Stockroom[]>(),
  ]);
  return [...current, ...previous].sort((a,b) => a.name.localeCompare(b.name,"ro"));
}

export async function get(id: string, session?: ClientSession) {
  return await Model.findOne({ id }).session(session ?? null).lean<Stockroom>()
    ?? Legacy.findOne({ id, kind }).session(session ?? null).lean<Stockroom>();
}

export async function save(name: string, id: string, create: boolean, extra: object = {}) {
  const filter = { name, id: { $ne: id } };
  if (await Legacy.exists({ kind, ...filter }).collation(collation)
    || await Model.exists(filter).collation(collation)) return false;
  if (create) {
    await Model.create({ ...extra, id, name });
    return true;
  }
  const changed = await Model.updateOne({ id }, { $set: { name } });
  if (changed.matchedCount) return true;
  return !!(await Legacy.updateOne({ kind, id }, { $set: { name } })).matchedCount;
}

// Blocăm aceeași înregistrare pe care lucrează schimbarea gestionarului.
export async function lockRoom(id: string, session: ClientSession) {
  const update = { $inc: { revision: 1 } };
  return await Model.findOneAndUpdate({id},update,{session}).lean<Stockroom>()
    ?? Legacy.findOneAndUpdate({kind,id},update,{session}).lean<Stockroom>();
}

export async function managerTaken(managerId:string, accountId:string, id:string) {
  const filter = { id: {$ne:id}, $or:[{managerId},{accountId}] };
  return !!(await Legacy.exists({kind,...filter}) || await Model.exists(filter));
}

export async function changeManager(room: Stockroom, managerId: string, accountId: string, event: object) {
  const filter = { id: room.id, managerId: room.managerId, accountId: room.accountId };
  const update = { $set: { managerId, accountId }, $push: { history: event } };
  const result = await Model.updateOne(filter,update);
  return result.matchedCount ? result : Legacy.updateOne({kind,...filter},update);
}
