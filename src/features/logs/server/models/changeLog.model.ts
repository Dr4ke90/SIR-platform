import { Schema, model, models, type Model } from "mongoose";

import type {
  ChangeLog,
  FieldChange,
} from "@/features/logs/types/changeLog.type";

// Schema unei proprietăți modificate.
const fieldChangeSchema = new Schema<FieldChange>(
  {
    field: {
      type: String,
      required: true,
    },

    oldValue: {
      type: Schema.Types.Mixed,
      default: null,
    },

    newValue: {
      type: Schema.Types.Mixed,
      default: null,
    },
  },
  {
    _id: false,
  },
);

// Schema principală a istoricului modificărilor.
const changeLogSchema = new Schema<ChangeLog>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },

    operationId: {
      type: String,
      required: true,
    },

    entityType: {
      type: String,
      required: true,
      enum: [
        "equipment",
        "employee",
        "project",
        "department",
        "location",
        "stockroom",
      ],
    },

    entityId: {
      type: String,
      required: true,
    },

    userId: {
      type: String,
      required: true,
    },

    modifiedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    changes: {
      type: [fieldChangeSchema],
      required: true,
      validate: {
        validator: (changes: FieldChange[]) => changes.length > 0,
        message: "Logul trebuie să conțină cel puțin o modificare.",
      },
    },
  },
  {
    collection: "change_logs",
    versionKey: false,
  },
);

// Optimizăm căutarea istoricului unei entități.
changeLogSchema.index({
  entityType: 1,
  entityId: 1,
  modifiedAt: -1,
  _id: -1,
});

// Optimizăm căutarea modificărilor efectuate de un utilizator.
changeLogSchema.index({
  userId: 1,
  modifiedAt: -1,
  _id: -1,
});

// Permite identificarea tuturor modificărilor din aceeași operațiune.
changeLogSchema.index({
  operationId: 1,
});

// Optimizăm afișarea istoricului general.
changeLogSchema.index({
  modifiedAt: -1,
  _id: -1,
});

// Reutilizăm modelul existent pentru a evita recompilarea în Next.js.
const ChangeLogModel: Model<ChangeLog> =
  models.ChangeLog || model<ChangeLog>("ChangeLog", changeLogSchema);

export default ChangeLogModel;
