import ReturnSheetModel from "@/features/returns/server/models/returnSheets.model";
import { ClientSession } from "mongoose";
import { getLastSequence } from "@/infrastructure/counters/repositories/getLastSequence";

export async function getAllReturns() {
  return await ReturnSheetModel.find({}).lean();
}

export async function getOneReturn(id: string) {
  return await ReturnSheetModel.findOne({ id });
}

export async function updateReturn(id: string, updateData: any) {
  return await ReturnSheetModel.findOneAndUpdate({ id }, updateData, {
    new: true,
    runValidators: true,
  });
}

export async function createReturn(data: any, session: ClientSession) {
  const [newReturn] = await ReturnSheetModel.create([data], { session });
  return newReturn;
}

// Identificăm ultimul număr utilizat în colecția veche de retururi.
export async function getLastReturnSequence(
  session?: ClientSession,
): Promise<number> {
  return getLastSequence(ReturnSheetModel, "R", session);
}
