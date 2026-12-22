import { Schema, model, models, type Model } from "mongoose";

import type { CounterDocument } from "@/infrastructure/counters/types/counter.type";

// Schema pentru numerotarea automată a documentelor.
const counterSchema = new Schema<CounterDocument>(
  {
    // Identificatorul unic al seriei de numerotare.
    _id: {
      type: String,
      required: true,
      trim: true,
    },

    // Ultimul număr alocat din serie.
    sequence: {
      type: Number,
      required: true,
      min: 0,
      max: Number.MAX_SAFE_INTEGER,
      validate: {
        validator: Number.isSafeInteger,
        message: "Contorul trebuie să fie un număr întreg valid.",
      },
    },
  },
  {
    collection: "counters",
    timestamps: true,
    versionKey: false,
    id: false,
  },
);

// Reutilizăm modelul existent pentru a evita recompilarea în Next.js.
const CounterModel =
  (models.Counter as Model<CounterDocument> | undefined) ??
  model<CounterDocument>("Counter", counterSchema);

export default CounterModel;
