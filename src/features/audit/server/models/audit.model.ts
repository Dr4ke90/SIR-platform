import "server-only";
import { Schema, model, models, type Model } from "mongoose";
import { events, type AuditRow } from "../../events";

// Păstrăm compatibilitatea cu structura existentă din MongoDB.
export type Entry = Omit<AuditRow, "id" | "at" | "packageId"> & {
  at: Date;
  roleId?: string;
};

const schema = new Schema<Entry>({
  at: { type: Date, required: true },
  actor: String, user: String, roleId: String,
  action: { type: String, required: true, enum: Object.keys(events) },
  changes: [String],
}, { collection: "audit_events", versionKey: false });

// Ordonarea include identificatorul pentru evenimentele din aceeași milisecundă.
schema.index({ at: -1, _id: -1 });
schema.index({ actor: 1, at: -1, _id: -1 });
schema.index({ user: 1, at: -1, _id: -1 });
schema.index({ action: 1, at: -1, _id: -1 });

export const Audit: Model<Entry> = models.AuditEvent || model("AuditEvent", schema);
