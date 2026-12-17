import "server-only";
import { Schema, model, models, type Model } from "mongoose";
import type { PermissionPackage } from "../../policy";

export interface PermissionPackageRecord {
  _id: string;
  name: string;
  key: string;
  rights: PermissionPackage["rights"];
}

const schema = new Schema<PermissionPackageRecord>(
  {
    _id: String,
    name: { type: String, required: true },
    key: { type: String, required: true, unique: true },
    rights: [String],
  },
  { collection: "access_roles", timestamps: true },
);
export const PermissionPackageModel: Model<PermissionPackageRecord> =
  models.AccessRole || model("AccessRole", schema);
