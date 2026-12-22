import mongoose from "mongoose";

import { loadModule } from "./loadModule.mjs";


// Încărcăm modelul Movement și subschemele sale
// într-o instanță Mongoose izolată.
export function loadMovementModel() {
  const instance = new mongoose.Mongoose();

  // Dezactivăm operațiunile automate asupra bazei de date.
  instance.set("autoCreate", false);
  instance.set("autoIndex", false);
  instance.set("bufferCommands", false);

  // Expunem exclusiv funcționalitățile Mongoose necesare modelului.
  const mongooseDependencies = {
    Schema: instance.Schema,
    model: instance.model.bind(instance),
    models: instance.models,
  };

  // Încărcăm configurația tipurilor de mișcări.
  const movementTypes = loadModule(
    "src/features/movements/constants/movementTypes.ts",
  );

  // Încărcăm validatorul tipului de mișcare.
  const movementTypeValidator = loadModule(
    "src/features/movements/utils/isMovementType.ts",
    {
      "@/features/movements/constants/movementTypes": movementTypes,
    },
  );

  // Încărcăm schemele informațiilor istorice.
  const snapshots = loadModule(
    "src/features/movements/server/models/movementSnapshot.schema.ts",
    {
      mongoose: mongooseDependencies,
    },
  );

  // Încărcăm schema participanților și discriminatorii.
  const parties = loadModule(
    "src/features/movements/server/models/movementParty.schema.ts",
    {
      mongoose: mongooseDependencies,

      "@/features/movements/server/models/movementSnapshot.schema": snapshots,
    },
  );

  // Încărcăm schema echipamentelor.
  const items = loadModule(
    "src/features/movements/server/models/movementItem.schema.ts",
    {
      mongoose: mongooseDependencies,

      "@/features/movements/server/models/movementSnapshot.schema": snapshots,
    },
  );

  // Încărcăm modelul principal cu toate dependențele reale.
  const movement = loadModule(
    "src/features/movements/server/models/movement.model.ts",
    {
      mongoose: mongooseDependencies,

      "@/features/movements/constants/movementTypes": movementTypes,

      "@/features/movements/utils/isMovementType": movementTypeValidator,

      "@/features/movements/server/models/movementParty.schema": parties,

      "@/features/movements/server/models/movementItem.schema": items,
    },
  );

  return movement.default;
}
