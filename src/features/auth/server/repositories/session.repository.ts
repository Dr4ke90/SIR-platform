import "server-only";
import { Sessions, type SessionGroup } from "../models/session.model";
import { SESSION } from "../../constants/session.constants";

// Eliminăm sesiunile expirate înainte de a selecta ultimele trei autentificări.
// TTL asigură doar curățarea documentelor și nu decide accesul.
export async function insertSession(
  userId: string,
  entry: SessionGroup["active"][number],
) {
  const valid = {
    $filter: {
      input: { $ifNull: ["$active", []] },
      as: "item",
      cond: {
        $and: [
          { $gt: ["$$item.expiresAt", entry.createdAt] },
          { $gt: ["$$item.lastActivityAt", entry.createdAt - SESSION.idle] },
        ],
      },
    },
  };
  await Sessions.updateOne(
    { _id: userId },
    [
      {
        $set: {
          active: {
            $slice: [
              { $concatArrays: [valid, { $literal: [entry] }] },
              -SESSION.limit,
            ],
          },
          cleanupAt: { $max: ["$cleanupAt", new Date(entry.expiresAt)] },
        },
      },
    ],
    { upsert: true, updatePipeline: true },
  );
}

export function findSessions(userId?: string) {
  return Sessions.find(userId === undefined ? {} : { _id: userId }).lean();
}

// Filtrul împiedică reactivarea unei sesiuni revocate sau expirate între două cereri.
export async function touchSession(userId: string, sid: string, now: number) {
  const result = await Sessions.updateOne(
    {
      _id: userId,
      active: {
        $elemMatch: {
          sid,
          expiresAt: { $gt: now },
          lastActivityAt: { $gt: now - SESSION.idle },
        },
      },
    },
    { $max: { "active.$.lastActivityAt": now } },
  );
  return result.matchedCount === 1;
}

export async function removeSessions(
  userId: string,
  target: { sid: string } | { except: string } | "all",
) {
  if (target === "all") return Sessions.deleteOne({ _id: userId });
  const sid = "except" in target ? { $ne: target.except } : target.sid;
  return Sessions.updateOne({ _id: userId }, { $pull: { active: { sid } } });
}

// Reînnoim sesiunea curentă după schimbarea parolei.
// Păstrăm dispozitivul și data inițială de expirare.
export async function rotateSession(
  userId: string,
  currentSid: string,
  newSid: string,
  currentVersion: string,
  newVersion: string,
) {
  const now = Date.now();

  // Actualizăm exclusiv sesiunea curentă, dacă aceasta
  // există, nu a expirat și nu a fost revocată.
  const result = await Sessions.updateOne(
    {
      _id: userId,
      active: {
        $elemMatch: {
          sid: currentSid,
          version: currentVersion,
          expiresAt: { $gt: now },
          lastActivityAt: { $gt: now - SESSION.idle },
        },
      },
    },
    {
      $set: {
        "active.$.sid": newSid,
        "active.$.version": newVersion,
        "active.$.lastActivityAt": now,
      },
    },
  );

  // Confirmăm că sesiunea a fost actualizată.
  return result.modifiedCount === 1;
}
