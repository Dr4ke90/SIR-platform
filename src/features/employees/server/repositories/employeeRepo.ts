import { EmployeeType } from "@/features/employees/types/employee.type";
import EmployeeModel from "@/features/employees/server/models/employee.model";
import { ClientSession } from "mongoose";

export async function getAllEmployees() {
  return await EmployeeModel.find({}).lean();
}

export async function getEmployeeById(id: string) {
  return await EmployeeModel.findOne({ id });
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
