import { move } from "@/features/equipment/server/services/equipmentCustodyService";
import type { Actor } from "@/features/stockrooms/server/services/stockroomService";
import mongoose from "mongoose";
import * as handoverRepository from "@/features/handovers/server/repositories/handoverRepo";
import * as employeeRepo from "@/features/employees/server/repositories/employeeRepo";
import * as projectRepo from "@/features/projects/server/repositories/projectRepo";
import * as usersRepo from "@/features/users/server/repositories/usersRepo";

export async function getHandoversList() {
  const [handovers, employees, projects, users] = await Promise.all([
    handoverRepository.getAllHandovers(),
    employeeRepo.getAllEmployees(),
    projectRepo.getAllProjects(),
    usersRepo.getAllUsers(),
  ]);

  const enrichedHandovers = handovers.map((handover) => {
    const handoverPersonName =
      (handover.stockroomId ? employees : users).find((u) => u.id === handover.handoverPersonId)?.name || "-";

    const recipientPersonName =
      employees.find((e) => e.id === handover.recipientPersonId)?.name || "-";

    const projectName =
      projects.find((p) => p.id === handover.projectId)?.name || "-";

    const equipmentCount = Array.isArray(handover.eqList)
      ? handover.eqList.length
      : 0;

    return {
      ...handover,
      handoverPersonName: handoverPersonName || "-",
      recipientPersonName: recipientPersonName || "-",
      projectName: projectName || "-",
      eqNo: equipmentCount || 0,
    };
  });

  return enrichedHandovers;
}

export async function getHandoverDetails(id: string) {
  const handover = await handoverRepository.getOneHandover(id);

  if (!handover) {
    const error = new Error("Handover sheet not found");
    Object.assign(error, {statusCode:404});
    throw error;
  }

  return handover;
}

export async function updateHandoverDetails(id: string, updateData: {notes: unknown[]}) {
  const updatedHandover = await handoverRepository.updateHandover(
    id,
    updateData,
  );

  if (!updatedHandover) {
    const error = new Error("Handover sheet not found");
    Object.assign(error, {statusCode:404});
    throw error;
  }

  return updatedHandover;
}

// Mișcarea și documentul se confirmă împreună sau se anulează integral.
export async function processHandover(body: Record<string,unknown>, actor: Actor) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const document = await move(actor, body, false, session);
      return handoverRepository.createHandover(document, session);
    });
  } finally { await session.endSession(); }
}
