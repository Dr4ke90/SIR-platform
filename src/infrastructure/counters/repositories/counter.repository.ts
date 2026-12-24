import type { ClientSession } from "mongoose";

import CounterModel from "@/infrastructure/counters/models/counter.model";

// Returnăm valoarea curentă fără să modificăm contorul.
export async function getCurrentSequence(
  counterId: string,
  session?: ClientSession,
): Promise<number | null> {
  const query = CounterModel.findById(counterId).select("sequence");

  // Participăm la tranzacție atunci când aceasta este furnizată.
  if (session) {
    query.session(session);
  }

  const counter = await query.lean();

  return counter?.sequence ?? null;
}

// Inițializăm contorul exclusiv dacă acesta nu există.
// Contoarele existente își păstrează valoarea curentă.
export async function initializeSequence(
  counterId: string,
  initialSequence: number,
  session: ClientSession,
): Promise<void> {
  // Inițializarea trebuie să participe la tranzacția de salvare.
  if (!session.inTransaction()) {
    throw new Error("Inițializarea contorului necesită o tranzacție activă.");
  }

  // Validăm identificatorul contorului.
  if (!counterId.trim()) {
    throw new Error("Identificatorul contorului este obligatoriu.");
  }

  // Validăm valoarea inițială a contorului.
  if (
    !Number.isSafeInteger(initialSequence) ||
    initialSequence < 0 ||
    initialSequence >= Number.MAX_SAFE_INTEGER
  ) {
    throw new Error("Valoarea inițială a contorului este invalidă.");
  }

  const now = new Date();

  // Creăm documentul doar dacă identificatorul nu există deja.
  await CounterModel.updateOne(
    {
      _id: counterId,
    },
    {
      $setOnInsert: {
        sequence: initialSequence,
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      upsert: true,
      session,
      runValidators: true,
      timestamps: false,
    },
  );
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
