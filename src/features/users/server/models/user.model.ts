import { Schema, models, model } from "mongoose";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import logSchema from "@/shared/server/models/log.model";

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
    mustChangePassword: { type: Boolean, select: false, default: false },
    sessionVersion: { type: String, select: false },
    password: { type: String, required: true, select: false },
    role: { type: String, required: true },
    // Atribuirea este separată de rolul administrativ și de câmpul istoric permissions.
    accessRole: String,
    accessAllow: [String],
    accessDeny: [String],
    permissions: { type: [Object], default: [] },
    createdBy: { type: String, required: true },
    logs: { type: [logSchema], default: [] },
    notes: { type: [Object], default: [] },
  },
  { collection: "users", timestamps: true, optimisticConcurrency: true },
);

// Protecție suplimentară la serializare, inclusiv pentru documentele nou create.
userSchema.set("toJSON", {
  transform: (_doc, value) => {
    for (const key of ["password", "sessionVersion", "mustChangePassword"]) {
      Reflect.deleteProperty(value, key);
    }
    return value;
  },
});

userSchema.pre("save", async function () {
  // Dezactivarea revocă sesiunile inclusiv după reactivarea contului.
  if ((this.isModified("active") && !this.active) || this.isModified("role")) {
    this.sessionVersion = randomUUID();
  }
  if (!this.isModified("password")) return;

  // Schimbarea parolei invalidează toate sesiunile anterioare în aceeași scriere.
  this.sessionVersion = randomUUID();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

if (process.env.NODE_ENV !== "production" && models.user) {
  delete models.user;
}

const User = models.user || model("user", userSchema);

export default User;
