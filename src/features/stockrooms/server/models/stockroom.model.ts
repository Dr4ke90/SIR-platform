import { Schema, model, models } from "mongoose";

const schema = new Schema({
  id: { type: String, unique: true, required: true },
  name: { type: String, required: true, trim: true },
  departmentId: String, locationId: String, managerId: String, accountId: String,
  revision: { type: Number, default: 0 },
  history: [{ at: Date, actor: String, previous: String, manager: String, account: String, reason: String }],
}, { collection: "stockrooms" });
schema.index({ name: 1 }, { unique: true, collation: { locale: "ro", strength: 2 } });
// O persoană și contul asociat pot administra o singură gestiune.
schema.index({ managerId: 1 }, { unique: true, sparse: true });
schema.index({ accountId: 1 }, { unique: true, sparse: true });
export default models.Stockroom || model("Stockroom", schema);
