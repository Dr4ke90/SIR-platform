import "server-only";
import { randomUUID } from "node:crypto";
import { LoginAttemptModel, type LoginAttempt } from "../models/loginAttempt.model";

// Administratorul poate șterge doar contorul contului, independent de limita IP.
export function clearAccountBlock(key: string) {
  return LoginAttemptModel.deleteOne({ _id: key });
}

export function readBlocks(keys: string[]) {
  return LoginAttemptModel.find({ _id: { $in: keys }, blockedUntil: { $gt: Date.now() } })
    .select("_id blockedUntil").lean();
}

// Recalculăm decizia dacă o altă cerere a modificat contorul între citire și scriere.
export async function changeAttempt(
  key: string,
  change: (state: LoginAttempt, now: number) => number,
) {
  for (let retry = 0; retry < 12; retry++) {
    const previous = await LoginAttemptModel.findById(key).lean();
    const now = Date.now();
    const state: LoginAttempt = previous ?? {
      _id: key, revision: "", failures: 0, blockedUntil: 0,
      ipFailures: [], pending: [], expiresAt: new Date(0),
    };
    const revision = state.revision;
    const wait = change(state, now);
    state.revision = randomUUID();

    if (!previous) {
      try {
        await LoginAttemptModel.create(state);
        return wait;
      } catch (error) {
        // Două cereri pot încerca simultan să creeze primul document.
        if (error instanceof Error && "code" in error && error.code === 11000) continue;
        throw error;
      }
    }

    const filter = { _id: key, revision };
    const result = state.expiresAt.getTime() <= now
      ? await LoginAttemptModel.deleteOne(filter)
      : await LoginAttemptModel.replaceOne(filter, state);
    if ("deletedCount" in result ? result.deletedCount : result.matchedCount) return wait;
  }
  throw new Error("Contorul de autentificare este ocupat.");
}
