import type { ClientSession } from "mongoose";
import Legacy from "@/infrastructure/database/legacyUnit.model";
import Model from "../models/location.model";
import type { Location } from "../../types/location.type";
import { findEntityIdsByName } from "@/shared/server/repositories/findEntityIdsByName";
import { findEntitiesByIds } from "@/shared/server/repositories/findEntitiesByIds";

const kind = "locations";
const collation = { locale: "ro", strength: 2 };

export async function list() {
  const projection = "id name -_id";
  const [current, previous] = await Promise.all([
    Model.find({}, projection).lean<Location[]>(),
    Legacy.find({ kind }, projection).lean<Location[]>(),
  ]);
  return [...current, ...previous].sort((a, b) =>
    a.name.localeCompare(b.name, "ro"),
  );
}

// Identificăm locațiile după denumire în ambele colecții.
export function findLocationIdsByName(name: string): Promise<string[]> {
  return findEntityIdsByName({
    name,
    model: Model,
    legacyModel: Legacy,
    kind,
  });
}

// Încărcăm locațiile solicitate din colecția curentă
// și din colecția istorică.
export function findLocationsByIds(
  ids: readonly string[],
): Promise<Location[]> {
  return findEntitiesByIds<Location>({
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
      .lean<Location>()) ??
    Legacy.findOne({ id, kind })
      .session(session ?? null)
      .lean<Location>()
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
