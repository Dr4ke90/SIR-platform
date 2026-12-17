import { Schema, models, model } from "mongoose";
import logSchema from "@/shared/server/models/log.model";

const equipmentBaseSchema = new Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    type: { type: String, required: true },
    category: { type: String, required: true },
    model: { type: String, required: true },
    config: { type: String, required: true },
    series: { type: String, required: true },
    price: { type: Number, required: true },
    status: { type: String, default: "Nou" },
    notes: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    logs: { type: [logSchema], default: [] },
    pvRef: { type: [String], default: [] },
    inventoryDate: { type: Date, default: Date.now },
    custodianId: { type: String, default: "E0000" },
    projectId: { type: String, default: "PJ0002" },
    refInvoice: { type: String, default: "" },
  },
  { discriminatorKey: "type", collection: "it_equipment", timestamps: true },
);

const EquipmentModel =
  models["it_equipment"] || model("it_equipment", equipmentBaseSchema);

export default EquipmentModel;
