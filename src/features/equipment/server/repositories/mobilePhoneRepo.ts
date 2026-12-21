import MobilePhoneModel from "@/features/equipment/server/models/discriminators/mobilePhoneDiscriminator";
import { ClientSession } from "mongoose";
import { MobileDevicesType } from "@/features/equipment/types/mobileDevices.type";
import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

// Citim toate telefoanele în reprezentarea internă.
export async function getAllMobilePhones() {
  return MobilePhoneModel.find({}).lean<StoredEquipment[]>();
}

// Citim un telefon individual, inclusiv istoricul persistent.
export async function getMobilePhoneById(id: string) {
  return MobilePhoneModel.findOne({ id }).lean<StoredEquipment | null>();
}

export async function createMobilePhone(
  data: MobileDevicesType,
  session?: ClientSession,
) {
  return await MobilePhoneModel.create([data], { session });
}

export async function updateMobilePhoneById(id: string, data: any) {
  return await MobilePhoneModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}

export async function updateMobilePhoneDataInTransaction(
  employeeId: string,
  projectId: string,
  pvId: string,
  eqList: string[],
  session: ClientSession,
) {
  return await MobilePhoneModel.updateMany(
    { id: { $in: eqList } },
    {
      $set: {
        custodianId: employeeId,
        projectId: projectId,
      },
      $push: { pvRef: pvId },
    },
    { session },
  );
}
