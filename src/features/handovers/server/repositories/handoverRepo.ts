import HandoverSheetModel from "@/features/handovers/server/models/handoversSheet.model";
import { ClientSession } from "mongoose";
import { getLastSequence } from "@/infrastructure/counters/repositories/getLastSequence";


export async function getAllHandovers() {
  return await HandoverSheetModel.find({}).lean();
}

export async function getOneHandover(id: string) {
  return await HandoverSheetModel.findOne({ id });
}

export async function updateHandover(id: string, updateData: any) {
  return await HandoverSheetModel.findOneAndUpdate({ id }, updateData, {
    new: true,
    runValidators: true,
  });
}

export async function createHandover(data: any, session: ClientSession) {
  const [newHandover] = await HandoverSheetModel.create([data], { session });
  return newHandover;
}


// Identificăm ultimul număr utilizat în colecția veche de predări.
export async function getLastHandoverSequence(
  session?: ClientSession,
): Promise<number> {
  return getLastSequence(HandoverSheetModel, "P", session);
}