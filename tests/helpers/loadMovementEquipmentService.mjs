import { loadModule } from "./loadModule.mjs";

// Încărcăm serviciul echipamentelor folosind un repository
// simulat în memorie, fără conexiune la MongoDB.
export function loadMovementEquipmentService({
  equipment = [],
  assetsError = null,
} = {}) {
  // Memorăm apelurile pentru verificarea identificatorilor,
  // sesiunii și numărului de interogări.
  const calls = {
    assets: [],
  };

  // Încărcăm clasa reală de erori a modulului Mișcări.
  const movementError = loadModule(
    "src/features/movements/server/errors/MovementError.ts",
  );

  // Simulăm repository-ul echipamentelor.
  const equipmentCustodyRepo = {
    async assets(ids, session) {
      // Memorăm identificatorii solicitați și sesiunea primită.
      calls.assets.push({
        ids: [...ids],
        session,
      });

      // Simulăm eventualele erori de citire.
      if (assetsError) {
        throw assetsError;
      }

      // Reproducem comportamentul operatorului MongoDB $in.
      // Păstrăm ordinea colecției simulate pentru a verifica
      // dacă serviciul reconstruiește ordinea din formular.
      const requestedIds = new Set(ids);

      return equipment
        .filter((item) => requestedIds.has(item.id))
        .map((item) => structuredClone(item));
    },
  };

  // Încărcăm implementarea reală a serviciului.
  const service = loadModule(
    "src/features/movements/server/services/movementEquipment.service.ts",
    {
      "@/features/equipment/server/repositories/equipmentCustodyRepo":
        equipmentCustodyRepo,

      "@/features/movements/server/errors/MovementError": movementError,
    },
  );

  // Expunem metodele serviciului și apelurile înregistrate.
  return {
    ...service,
    ...movementError,
    calls,
  };
}
