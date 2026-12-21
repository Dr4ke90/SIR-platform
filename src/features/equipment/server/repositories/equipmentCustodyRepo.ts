import type { ClientSession } from "mongoose";
import Model from "@/features/equipment/server/models/equipmentBaseSchema";
import type { Asset } from "../../utils/custodyRules";

export const assets = (ids: string[], session: ClientSession) =>
  Model.find({ id: { $in: ids } }).session(session).lean<(Asset & {type:string;category:string})[]>();

export function record(id: string, values: object, event: object, session: ClientSession, documentId?: string) {
  return Model.updateOne({ id }, { $set: values,
    $push: { stockHistory: event, ...(documentId && { pvRef: documentId }) } }, {session});
}
