import "server-only";
import { randomUUID } from "node:crypto";
import UserModel from "@/features/users/server/models/user.model";
import {
  PermissionPackageModel,
  type PermissionPackageRecord,
} from "../models/permissionPackage.model";
import type { PermissionAssignment } from "../../policy";

export function getPermissionPackageById(id: string) {
  return PermissionPackageModel.findById(id).lean();
}

export function getAllPermissionPackages() {
  return PermissionPackageModel.find().sort({ name: 1 }).lean();
}

export function getPermissionAssignments() {
  return UserModel.find({ role: "user" })
    .select("id accessRole accessAllow accessDeny")
    .lean();
}

export function assignPermissionPackage(userId: string, rules: PermissionAssignment) {
  return UserModel.updateOne(
    { id: userId, role: "user", active: { $ne: false } },
    {
      $set: {
        accessRole: rules.packageId,
        accessAllow: rules.allow,
        accessDeny: rules.deny,
      },
      $inc: { __v: 1 },
    },
  );
}

export async function savePermissionPackage(
  id: string,
  fields: Omit<PermissionPackageRecord, "_id">,
) {
  if (id)
    return (
      await PermissionPackageModel.updateOne({ _id: id }, { $set: fields })
    ).matchedCount
      ? id
      : null;
  const packageId = randomUUID();
  await PermissionPackageModel.create({ _id: packageId, ...fields });
  return packageId;
}

export function isPermissionPackageAssigned(id: string) {
  return UserModel.exists({ accessRole: id });
}

export function deletePermissionPackage(id: string) {
  return PermissionPackageModel.deleteOne({ _id: id });
}
