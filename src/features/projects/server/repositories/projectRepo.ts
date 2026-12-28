import { EmployeeType } from "@/features/employees/types/employee.type";
import { ClientSession } from "mongoose";
import ProjectModel from "@/features/projects/server/models/project.model";
import { buildNameFilter } from "@/shared/server/filters/buildNameFilter";
import { findEntitiesByIds } from "@/shared/server/repositories/findEntitiesByIds";
import type { ProjectType } from "@/features/projects/types/project.type";

export async function getAllProjects() {
  return await ProjectModel.find({}).lean();
}

// Identificăm proiectele după denumire și returnăm exclusiv
// identificatorii necesari filtrării entităților asociate.
export async function findProjectIdsByName(name: string): Promise<string[]> {
  const filter = buildNameFilter(name);

  // Evităm interogarea colecției pentru o căutare goală.
  if (!filter) {
    return [];
  }

  // Citim exclusiv identificatorii proiectelor corespunzătoare.
  const projects = await ProjectModel.find(filter, {
    _id: 0,
    id: 1,
  })
    .lean<{ id: string }[]>()
    .exec();

  return projects.map((project) => project.id);
}

// Încărcăm exclusiv identificatorii și denumirile proiectelor
// necesare paginii curente.
export function findProjectsByIds(
  ids: readonly string[],
): Promise<Pick<ProjectType, "id" | "name">[]> {
  return findEntitiesByIds<Pick<ProjectType, "id" | "name">>({
    ids,
    model: ProjectModel,
    projection: {
      _id: 0,
      id: 1,
      name: 1,
    },
  });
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
