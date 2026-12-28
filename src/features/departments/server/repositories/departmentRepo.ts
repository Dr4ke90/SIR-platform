import type { ClientSession } from "mongoose";
import Legacy from "@/infrastructure/database/legacyUnit.model";
import Model from "../models/department.model";
import type { Department } from "../../types/department.type";
import { findEntityIdsByName } from "@/shared/server/repositories/findEntityIdsByName";
import { findEntitiesByIds } from "@/shared/server/repositories/findEntitiesByIds";

const kind = "departments";
const collation = { locale: "ro", strength: 2 };

export async function list() {
  const projection = "id name -_id";
  const [current, previous] = await Promise.all([
    Model.find({}, projection).lean<Department[]>(),
    Legacy.find({ kind }, projection).lean<Department[]>(),
  ]);
  return [...current, ...previous].sort((a, b) =>
    a.name.localeCompare(b.name, "ro"),
  );
}

// Identificăm departamentele după denumire în ambele colecții.
export function findDepartmentIdsByName(name: string): Promise<string[]> {
  return findEntityIdsByName({
    name,
    model: Model,
    legacyModel: Legacy,
    kind,
  });
}

// Încărcăm departamentele solicitate din colecția curentă
// și din colecția istorică.
export function findDepartmentsByIds(
  ids: readonly string[],
): Promise<Department[]> {
  return findEntitiesByIds<Department>({
    ids,
    model: Model,
    projection: {
      _id: 0,
      id: 1,
      name: 1,
    },
    legacy: {
      model: Legacy,
      kind,
    },
  });
}

export async function get(id: string, session?: ClientSession) {
  return (
    (await Model.findOne({ id })
      .session(session ?? null)
      .lean<Department>()) ??
    Legacy.findOne({ id, kind })
      .session(session ?? null)
      .lean<Department>()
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
