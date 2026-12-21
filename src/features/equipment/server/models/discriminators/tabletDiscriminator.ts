import { Schema } from "mongoose";
import EquipmentModel from "@/features/equipment/server/models/equipmentBaseSchema";

const tabletSchema = new Schema({
  imei: { type: String, default: "" },
  simNo: { type: String, default: "" },
  simSn: { type: String, default: "" },
});

// Reutilizăm discriminatorul existent sau îl înregistrăm
// dacă modelul nu a fost încă inițializat.
const TabletModel =
  EquipmentModel.discriminators?.Tableta ??
  EquipmentModel.discriminator("Tableta", tabletSchema);

export default TabletModel;
