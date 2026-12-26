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
    createdBy: {
      type: String,
      default: null,
      immutable: true,
    },
    updatedBy: {
      type: String,
      default: null,
    },
    logs: { type: [logSchema], default: [] },
    pvRef: { type: [String], default: [] },
    inventoryDate: { type: Date, default: Date.now },
    custodianId: { type: String, default: null },
    projectId: { type: String, default: null },
    stockroomId: String,
    originRoomId: String,
    locationId: String,
    departmentId: String,
    stockStatus: String,
    assignmentMode: {
      type: String,
      enum: ["mobile", "fixed"],
      default: null,
    },
    stockHistory: [
      {
        operationId: String,
        at: Date,
        actor: String,
        action: String,
        assignmentMode: {
          type: String,
          enum: ["mobile", "fixed"],
        },
        reason: String,
        documentId: String,
        from: String,
        to: String,
        stockroomId: String,
        employee: String,
        project: String,
        departmentId: String,
        locationId: String,
      },
    ],
    refInvoice: { type: String, default: "" },
  },
  {
    discriminatorKey: "type",

    collection: "equipment",

    timestamps: true,
  },
);

// Reutilizăm modelul existent pentru a evita recompilarea
// acestuia în timpul reîncărcărilor Next.js.
const EquipmentModel =
  models.Equipment || model("Equipment", equipmentBaseSchema);

export default EquipmentModel;
