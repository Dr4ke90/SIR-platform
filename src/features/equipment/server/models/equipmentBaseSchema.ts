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
    // Departamentul proprietar al echipamentului.
    // Se stabilește la recepție și se păstrează la predare și retur.
    ownerDepartmentId: {
      type: String,
      trim: true,
      default: null,
    },

    // Departamentul în care este utilizat echipamentul.
    departmentId: String,

    // Angajatul care are echipamentul în custodie.
    custodianId: {
      type: String,
      default: null,
    },

    // Proiectul în care este utilizat echipamentul.
    projectId: {
      type: String,
      default: null,
    },

    // Gestiunea curentă și gestiunea de origine.
    stockroomId: String,
    originRoomId: String,

    // Locația fizică a echipamentului.
    locationId: String,

    // Statusul operațional.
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
        // Contextul patrimonial și operațional la momentul evenimentului.
        ownerDepartmentId: String,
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
