// Compatibilitate pentru înregistrările anterioare separării colecțiilor.
// Nu creăm colecția sau indexurile vechi la instalările noi.
import { Schema, model, models } from "mongoose";

const schema = new Schema({
  id: { type: String, unique: true, required: true },
  kind: { type: String, required: true, enum: ["departments", "locations", "stockrooms"] },
  name: { type: String, required: true },
  departmentId: String, locationId: String, managerId: String, accountId: String,
  revision: { type: Number, default: 0 },
  history: [{ at: Date, actor: String, previous: String, manager: String, account: String, reason: String }],
}, { autoCreate:false, autoIndex:false });
schema.index({ kind: 1, name: 1 }, { unique: true, collation: { locale: "ro", strength: 2 } });
// O persoană și contul asociat pot administra o singură gestiune.
schema.index({ managerId: 1 }, { unique: true, sparse: true });
schema.index({ accountId: 1 }, { unique: true, sparse: true });
export default models.OrganizationUnit || model("OrganizationUnit", schema);
