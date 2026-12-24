import "server-only";

import { Schema } from "mongoose";

import type { MovementItemDocument } from "@/features/movements/types/movementItem.type";

import { movementItemSnapshotSchema } from "@/features/movements/server/models/movementSnapshot.schema";

// Schema unui echipament inclus într-un proces-verbal.
export const movementItemSchema = new Schema<MovementItemDocument>(
  {
    // Identificatorul echipamentului din inventar.
    equipmentId: {
      type: String,
      required: true,
      trim: true,
    },

    // Starea fizică a echipamentului la momentul operațiunii.
    condition: {
      type: String,
      required: true,
      trim: true,
    },

    // Modul de alocare rezultat în urma operațiunii.
    assignmentMode: {
      type: String,
      enum: ["mobile", "fixed"],
      default: null,
    },

    // Observațiile individuale ale echipamentului.
    notes: {
      type: String,
      trim: true,
      default: "",
    },

    // Statusul rezultat în urma unui retur.
    returnStatus: {
      type: String,
      enum: ["Disponibil", "Defect"],
    },

    // Motivul este obligatoriu pentru echipamentele
    // returnate cu statusul Defect.
    defectReason: {
      type: String,
      trim: true,

      required: function (this: MovementItemDocument) {
        return this.returnStatus === "Defect";
      },

      validate: {
        // Permitem completarea motivului exclusiv pentru
        // echipamentele returnate cu statusul Defect.
        validator: function (value: string) {
          return (
            !value || ("returnStatus" in this && this.returnStatus === "Defect")
          );
        },

        message:
          "Motivul defectului este permis doar pentru echipamentele defecte.",
      },
    },

    // Informațiile tehnice ale echipamentului
    // la momentul emiterii procesului-verbal.
    snapshot: {
      type: movementItemSnapshotSchema,
      required: true,
    },
  },
  {
    _id: false,
    id: false,

    // Prevenim eliminarea silențioasă a proprietăților necunoscute.
    strict: "throw",
  },
);
