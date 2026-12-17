import { Schema } from "mongoose";
import EquipmentModel from "@/features/equipment/server/models/equipmentBaseSchema";

const desktopSchema = new Schema({});

const Desktop =
  EquipmentModel.discriminators?.Desktop ||
  EquipmentModel.discriminator("Desktop", desktopSchema);

export default Desktop;
