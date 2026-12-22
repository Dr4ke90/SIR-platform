import { can, device, type Access } from "@/features/permissions/policy";
import * as projectRepository from "@/features/projects/server/repositories/projectRepo";
import * as equipRepository from "@/features/equipment/server/repositories/equipmentRepo";
import * as requirementRepository from "@/features/requirements/server/repositories/requirementRepo";
import * as employeeRepository from "@/features/employees/server/repositories/employeeRepo";
import type { ClientSession } from "mongoose";

export async function readAllProjects(actor: Access) {
  const [projects, equipment, requirements, employees] = await Promise.all([
    projectRepository.getAllProjects(),
    equipRepository.getAllEquipment(),
    requirementRepository.getAllRequirements(),
    employeeRepository.getAllEmployees(),
  ]);

  const counts = new Map<string, number>();
  for (const item of equipment) {
    if (
      !can(actor, device(item)) ||
      item.stockroomId ||
      item.custodianId === "E0000" ||
      !item.projectId
    )
      continue;
    counts.set(item.projectId, (counts.get(item.projectId) ?? 0) + 1);
  }
  const projectsWithCounts = projects.map((project) => {
    const projectEquipmentCount = counts.get(project.id) ?? 0;
    const projectRequirementsCount = requirements.filter(
      (r) => r.projectId === project.id,
    ).length;

    const projectTeam = employees
      .filter((e) => e.projects?.includes(project.id) && e.id !== "E0000")
      .slice(0, 3)
      .map((e) => e.name);

    return {
      ...project,
      eqNo: projectEquipmentCount,
      necesarCount: projectRequirementsCount,
      teamMembers: projectTeam,
    };
  });

  return projectsWithCounts;
}

// Permitem citirea proiectului inclusiv în cadrul unei tranzacții.
export async function readProjectById(id: string, session?: ClientSession) {
  return projectRepository.getProjectById(id, session);
}

export async function addProject(
  data: Parameters<typeof projectRepository.createProject>[0],
) {
  return await projectRepository.createProject(data);
}

export async function updateProject(
  id: string,
  data: Parameters<typeof projectRepository.updateProjectById>[1],
) {
  return await projectRepository.updateProjectById(id, data);
}
