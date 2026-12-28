import { loadModule } from "./loadModule.mjs";
import { loadEquipmentGroups } from "./loadEquipmentGroups.mjs";

// Încărcăm validatorii inventarului într-un context izolat,
// fără Next.js, MongoDB sau conexiuni externe.
export function loadEquipmentQueryValidators() {
  // Încărcăm constantele comune de paginare.
  const paginationConstants = loadModule(
    "src/shared/constants/pagination.constants.ts",
  );

  // Încărcăm validatorul comun de paginare.
  const pagination = loadModule(
    "src/shared/server/validators/validatePagination.ts",
    {
      "@/shared/constants/pagination.constants": paginationConstants,
    },
  );

  // Încărcăm configurația interogărilor inventarului.
  const equipmentQueryConstants = loadModule(
    "src/features/equipment/constants/equipmentQuery.constants.ts",
  );

  // Încărcăm statusurile reale ale echipamentelor.
  const equipmentAssignment = loadModule(
    "src/features/equipment/types/equipmentAssignment.type.ts",
  );

  // Încărcăm clasa de eroare specifică interogărilor.
  const equipmentQueryError = loadModule(
    "src/features/equipment/server/errors/EquipmentQueryError.ts",
  );

  // Încărcăm configurația reală a grupurilor de echipamente.
  const { equipmentFilters: equipmentGroups } = loadEquipmentGroups();

  // Încărcăm validatorul filtrelor individuale.
  const equipmentFilters = loadModule(
    "src/features/equipment/server/validators/validateEquipmentFilters.ts",
    {
      "@/features/equipment/constants/equipmentQuery.constants":
        equipmentQueryConstants,

      "@/features/equipment/constants/equipmentFilters": equipmentGroups,

      "@/features/equipment/types/equipmentAssignment.type":
        equipmentAssignment,

      "@/features/equipment/server/errors/EquipmentQueryError":
        equipmentQueryError,
    },
  );
  // Încărcăm configurația reală a căutării globale.
  const equipmentSearchConstants = loadModule(
    "src/features/equipment/constants/equipmentSearch.constants.ts",
  );

  // Încărcăm validatorul principal al interogărilor.
  const equipmentQuery = loadModule(
    "src/features/equipment/server/validators/validateEquipmentQuery.ts",
    {
      "@/features/equipment/constants/equipmentQuery.constants":
        equipmentQueryConstants,

      "@/features/equipment/constants/equipmentSearch.constants":
        equipmentSearchConstants,

      "@/features/equipment/server/errors/EquipmentQueryError":
        equipmentQueryError,

      "@/features/equipment/server/validators/validateEquipmentFilters":
        equipmentFilters,

      "@/shared/server/validators/validatePagination": pagination,
    },
  );

  // Expunem implementările reale necesare testelor.
  return {
    ...paginationConstants,
    ...equipmentQueryConstants,
    ...equipmentSearchConstants,
    ...equipmentAssignment,
    ...equipmentQueryError,
    ...equipmentFilters,
    ...equipmentQuery,
  };
}
