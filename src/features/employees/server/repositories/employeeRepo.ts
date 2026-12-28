import { EmployeeType } from "@/features/employees/types/employee.type";
import EmployeeModel from "@/features/employees/server/models/employee.model";
import { ClientSession } from "mongoose";
import { buildNameFilter } from "@/shared/server/filters/buildNameFilter";
import { findEntitiesByIds } from "@/shared/server/repositories/findEntitiesByIds";

export async function getAllEmployees() {
  return await EmployeeModel.find({}).lean();
}

/// Identificăm angajații după nume și returnăm exclusiv
// identificatorii necesari filtrării entităților asociate.
export async function findEmployeeIdsByName(name: string): Promise<string[]> {
  const filter = buildNameFilter(name);

  // Evităm interogarea colecției pentru o căutare goală.
  if (!filter) {
    return [];
  }

  // Citim exclusiv identificatorii angajaților corespunzători.
  const employees = await EmployeeModel.find(filter, {
    _id: 0,
    id: 1,
  })
    .lean<{ id: string }[]>()
    .exec();

  return employees.map((employee) => employee.id);
}

// Încărcăm exclusiv identificatorii și numele angajaților
// necesari paginii curente.
export function findEmployeesByIds(
  ids: readonly string[],
): Promise<Pick<EmployeeType, "id" | "name">[]> {
  return findEntitiesByIds<Pick<EmployeeType, "id" | "name">>({
    ids,
    model: EmployeeModel,
    projection: {
      _id: 0,
      id: 1,
      name: 1,
    },
  });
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
