import { ClientSession } from "mongoose";
import TabletModel from "@/features/equipment/server/models/discriminators/tabletDiscriminator";
import { MobileDevicesType } from "@/features/equipment/types/mobileDevices.type";
import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

// Citim toate tabletele în reprezentarea internă.
export async function getAllTablets() {
  return TabletModel.find({}).lean<StoredEquipment[]>();
}

// Citim o tabletă individuală, inclusiv istoricul persistent.
export async function getTabletById(id: string) {
  return TabletModel.findOne({ id }).lean<StoredEquipment | null>();
}

export async function createTablet(
  data: MobileDevicesType,
  session?: ClientSession,
) {
  return await TabletModel.create([data], { session });
}

export async function updateTabletById(
  id: string,
  data: Partial<MobileDevicesType>,
) {
  return await TabletModel.findOneAndUpdate({ id }, data, {
    returnDocument: "after",
  });
}

export async function updateTabletDataInTransaction(
  employeeId: string,
  projectId: string,
  pvId: string,
  eqList: string[],
  session: ClientSession,
) {
  return await TabletModel.updateMany(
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
