import "server-only";

import { Schema } from "mongoose";

import type {
  MovementParty,
  EmployeeMovementParty,
  StockroomMovementParty,
} from "@/features/movements/types/movementParty.type";

import {
  employeeMovementSnapshotSchema,
  stockroomMovementSnapshotSchema,
} from "@/features/movements/server/models/movementSnapshot.schema";

// Schema de bază pentru participanții la mișcare.
// Proprietățile comune sunt moștenite de ambii discriminatori.
export const movementPartySchema = new Schema<
  Pick<MovementParty, "kind" | "projectId" | "departmentId" | "locationId">
>(
  {
    kind: {
      type: String,
      enum: ["employee", "stockroom"],
      required: true,
    },

    projectId: {
      type: String,
      trim: true,
      default: null,
    },

    departmentId: {
      type: String,
      trim: true,
      default: null,
    },

    locationId: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    _id: false,
    id: false,
    discriminatorKey: "kind",
  },
);

// Proprietățile specifice unui angajat.
const employeePartySchema = new Schema<
  Pick<EmployeeMovementParty, "employeeId" | "snapshot">
>(
  {
    employeeId: {
      type: String,
      required: true,
      trim: true,
    },

    // Păstrăm informațiile angajatului la emiterea documentului.
    snapshot: {
      type: employeeMovementSnapshotSchema,
      required: true,
    },
  },
  {
    _id: false,
    id: false,
  },
);

// Proprietățile specifice unei gestiuni.
const stockroomPartySchema = new Schema<
  Pick<StockroomMovementParty, "stockroomId" | "managerId" | "snapshot">
>(
  {
    stockroomId: {
      type: String,
      required: true,
      trim: true,
    },

    managerId: {
      type: String,
      required: true,
      trim: true,
    },

    // Păstrăm informațiile gestiunii și gestionarului
    // la momentul emiterii documentului.
    snapshot: {
      type: stockroomMovementSnapshotSchema,
      required: true,
    },
  },
  {
    _id: false,
    id: false,
  },
);

// Înregistrăm discriminatorul pentru angajați.
movementPartySchema.discriminator("employee", employeePartySchema);

// Înregistrăm discriminatorul pentru gestiuni.
movementPartySchema.discriminator("stockroom", stockroomPartySchema);
