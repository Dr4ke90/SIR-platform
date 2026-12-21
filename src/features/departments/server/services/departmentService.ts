import { randomUUID } from "node:crypto";
import * as repo from "../repositories/departmentRepo";

export const getDepartment = repo.get;

export const listDepartments = repo.list;

export async function saveDepartment(name: unknown, id?: string) {
  if (typeof name !== "string" || !name.trim() || name.length > 120) {
    return null;
  }

  const departmentId = id ?? randomUUID();
  const departmentName = name.trim();

  const saved = await repo.save(departmentName, departmentId, id === undefined);

  if (!saved) return null;

  return {
    id: departmentId,
    name: departmentName,
  };
}
