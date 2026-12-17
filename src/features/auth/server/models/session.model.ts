import "server-only";
import { Schema, model, models, type Model } from "mongoose";
import type { SessionInfo } from "../../types/session.type";

export interface SessionGroup {
  _id: string;
  active: (SessionInfo & { version: string })[];
  cleanupAt: Date;
}

// Un document per cont permite aplicarea limitei printr-o singură scriere atomică.
const schema = new Schema<SessionGroup>({
  _id: String,
  active: [{
    _id: false, sid: String, device: String, version: String,
    createdAt: Number, lastActivityAt: Number, expiresAt: Number,
  }],
  cleanupAt: { type: Date, expires: 0 },
}, { collection: "sessions", versionKey: false });

export const Sessions: Model<SessionGroup> =
  models.CoralSessions || model<SessionGroup>("CoralSessions", schema);
