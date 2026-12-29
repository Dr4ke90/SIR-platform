import EntryModel from "@/features/entries/server/models/entry.model";
import { EntryType } from "@/features/entries/types/entry.type";
import { ClientSession } from "mongoose";

export async function getAllEntries() {
  return await EntryModel.find({}).lean();
}

export async function getEntryById(id: string) {
  return await EntryModel.findOne({ id });
}

// Identificăm achiziția asociată unui echipament.
// Citim exclusiv proprietățile necesare paginii de detalii.
export async function getEntryByEquipmentId(equipmentId: string) {
  return EntryModel.findOne(
    { items: equipmentId },
    {
      _id: 0,
      id: 1,
      requirementId: 1,
      sn: 1,
      date: 1,
      vendor: 1,
    },
  )
    .lean()
    .exec();
}

export async function createEntry(data: EntryType, session?: ClientSession) {
  return await EntryModel.create([data], { session });
}

export async function updateEntryById(id: string, payload: Partial<EntryType>) {
  return await EntryModel.findOneAndUpdate({ id }, payload, {
    returnDocument: "after",
  });
}
