import { EmployeeType } from "@/features/employees/types/employee.type";
import EmployeeModel from "@/features/employees/server/models/employee.model";
import { ClientSession } from "mongoose";

export async function getAllEmployees() {
  return await EmployeeModel.find({}).lean();
}

// Citim angajatul folosind opțional sesiunea tranzacției curente.
export async function getEmployeeById(id: string, session?: ClientSession) {
  return EmployeeModel.findOne({ id })
    .session(session ?? null)
    .exec();
}

export async function createEmployee(
  data: EmployeeType,
  session?: ClientSession,
) {
  return await EmployeeModel.create([data], { session });
}

export async function updateEmployeeById(id: string, data: any) {
  return await EmployeeModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}
