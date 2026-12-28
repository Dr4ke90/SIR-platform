import { loadModule } from "./loadModule.mjs";
import { loadEquipmentGroups } from "./loadEquipmentGroups.mjs";

// Pregătim întregul sistem de filtrare al inventarului.
// Simulăm exclusiv repository-urile care accesează MongoDB.
export function loadEquipmentFilter(results = {}) {
  const calls = {
    employees: [],
    projects: [],
    departments: [],
    locations: [],
    stockrooms: [],
    placements: 0,
  };

  // Simulăm căutările după denumirea entităților asociate.
  function createLookup(resource) {
    return async (name) => {
      calls[resource].push(name);

      const result = results[resource];

      if (result instanceof Error) {
        throw result;
      }

      if (typeof result === "function") {
        return result(name);
      }

      return result ?? [];
    };
  }

  // Încărcăm expresia reală de clasificare a echipamentelor.
  const { groupExpression } = loadEquipmentGroups();

  // Registrul dependențelor utilizate de modulele reale.
  const dependencies = {
    "@/features/equipment/server/expressions/buildEquipmentGroupExpression":
      groupExpression,
    "@/features/employees/server/repositories/employeeRepo": {
      findEmployeeIdsByName: createLookup("employees"),
    },

    "@/features/projects/server/repositories/projectRepo": {
      findProjectIdsByName: createLookup("projects"),
    },

    "@/features/departments/server/repositories/departmentRepo": {
      findDepartmentIdsByName: createLookup("departments"),
    },

    "@/features/locations/server/repositories/locationRepo": {
      findLocationIdsByName: createLookup("locations"),
    },

    "@/features/stockrooms/server/repositories/stockroomRepo": {
      findStockroomIdsByName: createLookup("stockrooms"),

      async getStockroomPlacements() {
        calls.placements++;

        if (results.placements instanceof Error) {
          throw results.placements;
        }

        return results.placements ?? [];
      },
    },
  };

  // Încărcăm un modul real și îl înregistrăm automat
  // pentru utilizarea sa de către modulele următoare.
  function registerModule(path) {
    const module = loadModule(`src/${path}.ts`, dependencies);

    dependencies[`@/${path}`] = module;

    return module;
  }

  // ============================================================
  // DEPENDENȚE COMUNE
  // ============================================================

  const policy = registerModule("features/permissions/policy");

  registerModule("shared/utils/escapeRegex");

  registerModule("features/equipment/constants/equipmentSearch.constants");

  const { EquipmentQueryError } = registerModule(
    "features/equipment/server/errors/EquipmentQueryError",
  );

  // ============================================================
  // AUTORIZARE
  // ============================================================

  registerModule(
    "features/equipment/server/validators/validateEquipmentFilterAccess",
  );

  registerModule(
    "features/equipment/server/filters/buildEquipmentPermissionFilter",
  );

  // ============================================================
  // FILTRE DIRECTE
  // ============================================================

  registerModule(
    "features/equipment/server/filters/buildEquipmentDirectFilter",
  );

  registerModule(
    "features/equipment/server/filters/buildEquipmentStatusFilter",
  );

  registerModule(
    "features/equipment/server/filters/buildEquipmentAssignmentFilter",
  );

  // ============================================================
  // FILTRE RELAȚIONALE
  // ============================================================

  registerModule(
    "features/equipment/server/filters/buildEquipmentRelationIdFilter",
  );

  registerModule(
    "features/equipment/server/filters/buildEquipmentResolvedRelationFilter",
  );

  registerModule(
    "features/equipment/server/filters/buildEquipmentPlacementFilter",
  );

  registerModule(
    "features/equipment/server/services/resolveEquipmentRelationFilters",
  );

  registerModule(
    "features/equipment/server/services/buildEquipmentRelationFilter",
  );

  // ============================================================
  // CĂUTAREA GLOBALĂ
  // ============================================================

  registerModule(
    "features/equipment/server/filters/buildEquipmentGlobalSearchFilter",
  );

  registerModule(
    "features/equipment/server/services/resolveEquipmentGlobalSearchRelations",
  );

  registerModule(
    "features/equipment/server/services/buildEquipmentGlobalRelationFilter",
  );

  registerModule(
    "features/equipment/server/services/buildEquipmentSearchFilter",
  );

  // ============================================================
  // CONSTRUCTORUL FINAL
  // ============================================================

  const { buildEquipmentFilter } = registerModule(
    "features/equipment/server/services/buildEquipmentFilter",
  );

  // Expunem serviciul real și informațiile necesare testelor.
  return {
    calls,
    policy,
    EquipmentQueryError,
    buildEquipmentFilter,

    // Construim o interogare cu paginare implicită.
    async build(user, query = {}) {
      const result = await buildEquipmentFilter(user, {
        page: 1,
        pageSize: 50,
        ...query,
      });

      return structuredClone(result);
    },

    // Calculăm numărul total de apeluri către repository-uri.
    totalCalls() {
      return Object.values(calls).reduce(
        (total, value) => total + (Array.isArray(value) ? value.length : value),
        0,
      );
    },
  };
}
