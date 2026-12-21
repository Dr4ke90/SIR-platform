import { move } from "@/features/equipment/server/services/equipmentCustodyService";
import type { Actor } from "@/features/stockrooms/server/services/stockroomService";
import * as returnRepository from "@/features/returns/server/repositories/returnRepo";
import * as employeeRepo from "@/features/employees/server/repositories/employeeRepo";
import * as projectRepo from "@/features/projects/server/repositories/projectRepo";
import mongoose from "mongoose";

export async function readAllRetunnSheets() {
  const [returns, employees, projects] = await Promise.all([
    returnRepository.getAllReturns(),
    employeeRepo.getAllEmployees(),
    projectRepo.getAllProjects(),
  ]);

  const enrichedReturns = returns.map((r) => {
    const handoverPersonName =
      employees.find((u) => u.id === r.handoverPersonId)?.name || "-";

    const recipientPersonName =
      employees.find((e) => e.id === r.recipientPersonId)?.name || "-";

    const projectName = projects.find((p) => p.id === r.projectId)?.name || "-";

    const equipmentCount = Array.isArray(r.eqList) ? r.eqList.length : 0;

    return {
      ...r,
      handoverPersonName: handoverPersonName || "-",
      recipientPersonName: recipientPersonName || "-",
      projectName: projectName || "-",
      eqNo: equipmentCount || 0,
    };
  });

  return enrichedReturns;
}

export async function readReturnSheetDetails(id: string) {
  const response = await returnRepository.getOneReturn(id);

  if (!response) {
    const error = new Error("Return sheet not found");
    Object.assign(error, {statusCode:404});
    throw error;
  }

  return response;
}

export async function updateReturnDetails(id: string, updateData: {notes: unknown[]}) {
  const updatedReturn = await returnRepository.updateReturn(id, updateData);

  if (!updatedReturn) {
    const error = new Error("Return sheet not found");
    Object.assign(error, {statusCode:404});
    throw error;
  }

  return updatedReturn;
}

// Mișcarea și documentul se confirmă împreună sau se anulează integral.
export async function processReturn(body: Record<string,unknown>, actor: Actor) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const document = await move(actor, body, true, session);
      return returnRepository.createReturn(document, session);
    });
  } finally { await session.endSession(); }
}
