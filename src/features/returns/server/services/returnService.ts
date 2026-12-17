import * as returnRepository from "@/features/returns/server/repositories/returnRepo";
import * as employeeRepo from "@/features/employees/server/repositories/employeeRepo";
import * as projectRepo from "@/features/projects/server/repositories/projectRepo";
import mongoose from "mongoose";
import { updateEquipmentDataInTransaction } from "@/features/equipment/server/services/equipmentService";
import { updateTabletDataInTransaction } from "@/features/equipment/server/services/tabletService";
import { updateMobilePhoneDataInTransaction } from "@/features/equipment/server/services/mobilePhoneService";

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
    (error as any).statusCode = 404;
    throw error;
  }

  return response;
}

export async function updateReturnDetails(id: string, updateData: any) {
  const updatedReturn = await returnRepository.updateReturn(id, updateData);

  if (!updatedReturn) {
    const error = new Error("Return sheet not found");
    (error as any).statusCode = 404;
    throw error;
  }

  return updatedReturn;
}

export async function processReturn(body: any) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const newHandover = await returnRepository.createReturn(body, session);

    const itEquipment = body.eqList.filter((eq: string) =>
      eq.startsWith("CIT"),
    );
    const tabletEquipment = body.eqList.filter((eq: string) =>
      eq.startsWith("CTB"),
    );
    const mobilePhoneEquipment = body.eqList.filter((eq: string) =>
      eq.startsWith("CTM"),
    );
    if (itEquipment.length > 0) {
      const res = await updateEquipmentDataInTransaction(
        body.recipientPersonId,
        body.projectId,
        newHandover.id,
        itEquipment,
        session,
      );
      if (res.matchedCount === 0) throw new Error("Echipamente IT negăsite.");
    }

    if (tabletEquipment.length > 0) {
      const res = await updateTabletDataInTransaction(
        body.recipientPersonId,
        body.projectId,
        newHandover.id,
        tabletEquipment,
        session,
      );
      if (res.matchedCount === 0) throw new Error("Tablete negăsite.");
    }

    if (mobilePhoneEquipment.length > 0) {
      const res = await updateMobilePhoneDataInTransaction(
        body.recipientPersonId,
        body.projectId,
        newHandover.id,
        mobilePhoneEquipment,
        session,
      );
      if (res.matchedCount === 0) throw new Error("Telefoane negăsite.");
    }

    await session.commitTransaction();
    return newHandover;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}
