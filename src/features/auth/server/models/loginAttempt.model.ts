import "server-only";
import { Schema, model, models, type Model } from "mongoose";

export interface LoginAttempt {
  _id: string;
  revision: string;
  failures: number;
  blockedUntil: number;
  ipFailures: number[];
  pending: { id: string; until: number }[];
  expiresAt: Date;
}

// Cheia este un HMAC al identificatorului. Nu păstrăm nume, adrese sau parole.
const schema = new Schema<LoginAttempt>({
  _id: String,
  revision: { type: String, required: true },
  failures: Number,
  blockedUntil: Number,
  ipFailures: [Number],
  pending: [{ _id: false, id: String, until: Number }],
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: "login_attempts", versionKey: false });

export const LoginAttemptModel: Model<LoginAttempt> =
  models.LoginAttempt || model<LoginAttempt>("LoginAttempt", schema);
