import { EmployeeType } from "@/features/employees/types/employee.type";
import { ClientSession } from "mongoose";
import RequirementModel from "@/features/requirements/server/models/requirement.model";

export async function getAllRequirements() {
  return await RequirementModel.find({}).lean();
}

export async function getRequirementById(id: string) {
  return await RequirementModel.findOne({ id });
}

export async function createRequirement(
  data: EmployeeType,
  session?: ClientSession,
) {
  return await RequirementModel.create([data], { session });
}

export async function updateRequirementById(id: string, data: any) {
  return await RequirementModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}
