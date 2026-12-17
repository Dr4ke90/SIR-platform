import "server-only";
import { Audit, type Entry } from "../models/audit.model";
import type { Action } from "../../events";

export function append(entry: Entry) {
  return Audit.create(entry);
}

export interface Filters {
  user?: string;
  actions?: Action[];
  from?: Date;
  until?: Date;
}

// Istoricul unui cont include operațiile efectuate de el și cele care îl vizează.
export function readEvents({ user, actions, from, until }: Filters, offset: number, limit: number) {
  return Audit.find({
    ...(user && { $or: [{ actor: user }, { user }] }),
    ...(actions && { action: { $in: actions } }),
    ...((from || until) && { at: { ...(from && { $gte: from }), ...(until && { $lt: until }) } }),
  }).select("at actor user roleId action changes").sort({ at: -1, _id: -1 })
    .skip(offset).limit(limit).lean();
}
