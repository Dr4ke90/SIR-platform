import type { ClientSession } from "mongoose";

import CounterModel from "@/infrastructure/counters/models/counter.model";

// Returnează valoarea curentă fără să modifice contorul.
export async function getCurrentSequence(
  counterId: string,
): Promise<number | null> {
  const counter = await CounterModel.findById(counterId)
    .select("sequence")
    .lean();

  return counter?.sequence ?? null;
}

// Incrementează atomic contorul în cadrul tranzacției curente.
export async function incrementSequence(
  counterId: string,
  session: ClientSession,
): Promise<number> {
  const counter = await CounterModel.findOneAndUpdate(
    {
      _id: counterId,
      sequence: {
        $gte: 0,
        $lt: Number.MAX_SAFE_INTEGER,
      },
    },
    {
      $inc: { sequence: 1 },
    },
    {
      new: true,
      session,
      upsert: false,
      projection: { sequence: 1 },
    },
  ).lean();

  if (!counter) {
    throw new Error(
      `Contorul "${counterId}" nu este inițializat sau a atins limita maximă.`,
    );
  }

  return counter.sequence;
}
