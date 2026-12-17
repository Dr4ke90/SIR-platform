import { Schema } from "mongoose";
import EquipmentModel from "@/features/equipment/server/models/equipmentBaseSchema";

const KeyboardSchema = new Schema({});

const Keyboard =
  EquipmentModel.discriminators?.["Tastatura"] ||
  EquipmentModel.discriminator("Tastatura", KeyboardSchema);

export default Keyboard;
