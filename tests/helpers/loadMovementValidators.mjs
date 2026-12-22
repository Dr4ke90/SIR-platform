import { loadModule } from "./loadModule.mjs";

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";

// Încărcăm validatoarele reale ale modulului Mișcări
// într-un context izolat, fără acces la baza de date.
export function loadMovementValidators() {
  // Încărcăm clasa de erori.
  const movementError = loadModule(
    "src/features/movements/server/errors/MovementError.ts",
  );

  // Încărcăm configurația tipurilor de mișcare.
  const movementTypes = loadModule(
    "src/features/movements/constants/movementTypes.ts",
  );

  // Încărcăm funcția de verificare a tipului de mișcare.
  const movementTypeValidator = loadModule(
    "src/features/movements/utils/isMovementType.ts",
    {
      "@/features/movements/constants/movementTypes": movementTypes,
    },
  );

  // Încărcăm utilitarele comune de validare.
  const validationHelpers = loadModule(
    "src/features/movements/server/validators/validationHelpers.ts",
    {
      "@/features/movements/server/errors/MovementError": movementError,
    },
  );

  // Definim dependențele comune ale validatoarelor.
  const commonDependencies = {
    "@/features/movements/server/errors/MovementError": movementError,

    "@/features/movements/server/validators/validationHelpers":
      validationHelpers,
  };

  // Simulăm configurația prefixelor echipamentelor.
  const equipmentTypes = {
    EQUIPMENT_TYPES_CONFIG: [
      { prefix: "CIT" },
      { prefix: "CTB" },
      { prefix: "CTM" },
    ],
  };

  // Încărcăm validatorul echipamentelor.
  const movementItems = loadModule(
    "src/features/movements/server/validators/validateMovementItems.ts",
    {
      ...commonDependencies,

      "@/features/equipment/constants/equipmentTypes": equipmentTypes,
    },
  );

  // Încărcăm validatorul participanților.
  const movementParties = loadModule(
    "src/features/movements/server/validators/validateMovementParties.ts",
    commonDependencies,
  );

  // Încărcăm validatorul principal al procesului-verbal.
  const movementPayload = loadModule(
    "src/features/movements/server/validators/validateMovementPayload.ts",
    {
      ...commonDependencies,

      "@/features/movements/utils/isMovementType": movementTypeValidator,

      "@/features/movements/server/validators/validateMovementItems":
        movementItems,

      "@/features/movements/server/validators/validateMovementParties":
        movementParties,
    },
  );

  // Încărcăm configurația interogărilor.
  const movementQueryConstants = loadModule(
    "src/features/movements/constants/movementQuery.constants.ts",
  );

  // Încărcăm validatorul de paginare și sortare.
  const movementPagination = loadModule(
    "src/features/movements/server/validators/validateMovementPagination.ts",
    {
      ...commonDependencies,

      "@/features/movements/constants/movementQuery.constants":
        movementQueryConstants,
    },
  );

  // Încărcăm validatorul filtrelor folosind biblioteca reală
  // Day.js și pluginurile pentru UTC și fusuri orare.
  const movementFilters = loadModule(
    "src/features/movements/server/validators/validateMovementFilters.ts",
    {
      ...commonDependencies,

      dayjs: {
        __esModule: true,
        default: dayjs,
      },

      "dayjs/plugin/utc": {
        __esModule: true,
        default: utc,
      },

      "dayjs/plugin/timezone": {
        __esModule: true,
        default: timezone,
      },

      "@/features/movements/constants/movementTypes": movementTypes,

      "@/features/equipment/constants/equipmentTypes": equipmentTypes,

      "@/features/movements/utils/isMovementType": movementTypeValidator,
    },
  );

  // Încărcăm validatorul principal al interogărilor.
  const movementQuery = loadModule(
    "src/features/movements/server/validators/validateMovementQuery.ts",
    {
      ...commonDependencies,

      "@/features/movements/constants/movementQuery.constants":
        movementQueryConstants,

      "@/features/movements/server/validators/validateMovementPagination":
        movementPagination,

      "@/features/movements/server/validators/validateMovementFilters":
        movementFilters,
    },
  );

  // Expunem funcțiile necesare testelor izolate.
  return {
    ...movementError,
    ...movementTypeValidator,
    ...validationHelpers,
    ...movementItems,
    ...movementParties,
    ...movementPayload,
    ...movementPagination,
    ...movementFilters,
    ...movementQuery,
  };
}
