import "server-only";

import { Schema } from "mongoose";

import type {
  EmployeeMovementSnapshot,
  StockroomMovementSnapshot,
} from "@/features/movements/types/movementPartySnapshot.type";

import type { MovementItemSnapshot } from "@/features/movements/types/movementItem.type";

// Proprietățile organizaționale comune participanților.
const movementContextFields = {
  projectName: {
    type: String,
    trim: true,
    default: null,
  },

  departmentName: {
    type: String,
    trim: true,
    default: null,
  },

  locationName: {
    type: String,
    trim: true,
    default: null,
  },
};

// Informațiile angajatului la momentul emiterii documentului.
export const employeeMovementSnapshotSchema =
  new Schema<EmployeeMovementSnapshot>(
    {
      employeeName: {
        type: String,
        required: true,
        trim: true,
      },

      employeePosition: {
        type: String,
        trim: true,
        default: null,
      },

      ...movementContextFields,
    },
    {
      _id: false,
      id: false,
    },
  );

// Informațiile gestiunii și gestionarului la momentul emiterii.
export const stockroomMovementSnapshotSchema =
  new Schema<StockroomMovementSnapshot>(
    {
      stockroomName: {
        type: String,
        required: true,
        trim: true,
      },

      managerName: {
        type: String,
        required: true,
        trim: true,
      },

      managerPosition: {
        type: String,
        trim: true,
        default: null,
      },

      ...movementContextFields,
    },
    {
      _id: false,
      id: false,
    },
  );

// Proprietățile tehnice ale echipamentului
// la momentul emiterii procesului-verbal.
export const movementItemSnapshotSchema = new Schema<MovementItemSnapshot>(
  {
    type: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    model: {
      type: String,
      required: true,
      trim: true,
    },

    series: {
      type: String,
      trim: true,
      default: "",
    },

    config: {
      type: String,
      trim: true,
      default: "",
    },

    // Identificatorul gestiunii înainte de efectuarea operațiunii.
    stockroomId: {
      type: String,
      trim: true,
      default: null,
    },

    // Păstrăm denumirea istorică a gestiunii chiar dacă
    // aceasta este redenumită ulterior în aplicație.
    stockroomName: {
      type: String,
      trim: true,
      default: null,
    },

    // Modul de alocare al echipamentului înainte de operațiune.
    assignmentMode: {
      type: String,
      enum: ["mobile", "fixed"],
      default: null,
    },

    // Proprietăți specifice telefoanelor și tabletelor.
    imei: {
      type: String,
      trim: true,
    },

    simNo: {
      type: String,
      trim: true,
    },

    simSn: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false,
    id: false,

    // Respingem proprietățile necunoscute schemei.
    strict: "throw",
  },
);
