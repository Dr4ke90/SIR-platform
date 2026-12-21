import { Schema, model, models } from "mongoose";

const schema = new Schema({
  id: { type: String, unique: true, required: true },
  name: { type: String, required: true, trim: true },
}, { collection: "locations" });
schema.index({ name: 1 }, { unique: true, collation: { locale: "ro", strength: 2 } });
export default models.Location || model("Location", schema);
