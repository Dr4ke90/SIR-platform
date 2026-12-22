import { EmployeeType } from "@/features/employees/types/employee.type";
import { ClientSession } from "mongoose";
import ProjectModel from "@/features/projects/server/models/project.model";

export async function getAllProjects() {
  return await ProjectModel.find({}).lean();
}

// Citim proiectul folosind opțional sesiunea tranzacției curente.
export async function getProjectById(id: string, session?: ClientSession) {
  return ProjectModel.findOne({ id })
    .session(session ?? null)
    .exec();
}

export async function createProject(
  data: EmployeeType,
  session?: ClientSession,
) {
  return await ProjectModel.create([data], { session });
}

export async function updateProjectById(id: string, data: any) {
  return await ProjectModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}
