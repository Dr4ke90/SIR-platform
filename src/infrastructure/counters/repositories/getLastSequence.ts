import "server-only";

import type { ClientSession, Model } from "mongoose";

import { buildLastSequencePipeline } from "@/infrastructure/counters/utils/buildLastSequencePipeline";

// Identificăm cel mai mare număr utilizat într-o colecție.
export async function getLastSequence<T>(
  model: Model<T>,
  prefix: string,
  session?: ClientSession,
): Promise<number> {
  // Construim agregarea pentru prefixul solicitat.
  const pipeline = buildLastSequencePipeline(prefix);

  const query = model.aggregate<{ sequence: number }>(pipeline);

  // Participăm la tranzacție atunci când aceasta este furnizată.
  if (session) {
    query.session(session);
  }

  const [result] = await query.exec();

  // O colecție fără documente corespunzătoare pornește de la zero.
  if (!result) {
    return 0;
  }

  // Prevenim utilizarea valorilor numerice nesigure.
  if (!Number.isSafeInteger(result.sequence) || result.sequence < 0) {
    throw new Error("Numărul documentului existent este invalid.");
  }

  return result.sequence;
}
