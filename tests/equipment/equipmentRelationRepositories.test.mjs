import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createFindModel } from "../helpers/createFindModel.mjs";

// Încărcăm implementarea reală a repository-ului generic.
const lookupModule = loadModule(
  "src/shared/server/repositories/findEntitiesByIds.ts",
);

// ============================================================
// CONFIGURAȚIA REPOSITORY-URILOR
// ============================================================

const repositories = [
  {
    name: "Employees",
    path: "src/features/employees/server/repositories/employeeRepo.ts",
    model: "@/features/employees/server/models/employee.model",
    method: "findEmployeesByIds",
  },
  {
    name: "Projects",
    path: "src/features/projects/server/repositories/projectRepo.ts",
    model: "@/features/projects/server/models/project.model",
    method: "findProjectsByIds",
  },
  {
    name: "Departments",
    path: "src/features/departments/server/repositories/departmentRepo.ts",
    model: "../models/department.model",
    method: "findDepartmentsByIds",
    kind: "departments",
  },
  {
    name: "Locations",
    path: "src/features/locations/server/repositories/locationRepo.ts",
    model: "../models/location.model",
    method: "findLocationsByIds",
    kind: "locations",
  },
  {
    name: "Stockrooms",
    path: "src/features/stockrooms/server/repositories/stockroomRepo.ts",
    model: "../models/stockroom.model",
    method: "findStockroomsByIds",
    kind: "stockrooms",
  },
];

// ============================================================
// CONFIGURAREA MODELELOR SIMULATE
// ============================================================

function fixture(config, records = [], previous = []) {
  const current = createFindModel(records);
  const legacy = createFindModel(previous);

  const repository = loadModule(config.path, {
    [config.model]: {
      __esModule: true,
      default: current.model,
    },

    "@/infrastructure/database/legacyUnit.model": {
      __esModule: true,
      default: legacy.model,
    },

    "@/shared/server/repositories/findEntitiesByIds": lookupModule,

    "@/shared/server/repositories/findEntityIdsByName": {
      findEntityIdsByName() {
        throw new Error("Căutare după denumire neașteptată.");
      },
    },

    "@/shared/server/filters/buildNameFilter": {
      buildNameFilter() {
        throw new Error("Filtru după denumire neașteptat.");
      },
    },
  });

  return {
    find: repository[config.method],
    current,
    legacy,
  };
}

// ============================================================
// TESTE COMUNE TUTUROR REPOSITORY-URILOR
// ============================================================

for (const config of repositories) {
  const { name, kind } = config;

  test(`${name}: nu execută interogări pentru liste goale`, async () => {
    const f = fixture(config);

    const result = await f.find([]);

    assert.equal(result.length, 0);
    assert.equal(f.current.calls.length, 0);
    assert.equal(f.legacy.calls.length, 0);
  });

  test(`${name}: utilizează o singură interogare principală`, async () => {
    const f = fixture(config);

    await f.find(["A001", "A002", "A003"]);

    assert.equal(f.current.calls.length, 1);
  });

  test(`${name}: transmite identificatorii prin $in`, async () => {
    const f = fixture(config);

    await f.find(["A001", "A002"]);

    assert.deepEqual(f.current.calls[0].filter, {
      id: { $in: ["A001", "A002"] },
    });
  });

  test(`${name}: elimină identificatorii duplicați`, async () => {
    const f = fixture(config);

    await f.find(["A001", "A001", " A001 ", "A002"]);

    assert.deepEqual(f.current.calls[0].filter.id.$in, ["A001", "A002"]);
  });

  test(`${name}: utilizează proiecția minimală`, async () => {
    const f = fixture(config);

    await f.find(["A001"]);

    const expectedProjection = {
      _id: 0,
      id: 1,
      name: 1,
    };

    // Gestiunile necesită informațiile de amplasare.
    if (kind === "stockrooms") {
      expectedProjection.departmentId = 1;
      expectedProjection.locationId = 1;
    }

    assert.deepEqual(f.current.calls[0].projection, expectedProjection);
  });

  test(`${name}: utilizează lean și exec`, async () => {
    const f = fixture(config);

    await f.find(["A001"]);

    assert.equal(f.current.calls[0].lean, true);
    assert.equal(f.current.calls[0].exec, true);
  });

  test(`${name}: returnează entitățile solicitate`, async () => {
    const records = [
      { id: "A001", name: "Test A" },
      { id: "A002", name: "Test B" },
    ];

    const f = fixture(config, records);

    const result = await f.find(["A001", "A002"]);

    assert.deepEqual(structuredClone(result), records);
  });

  // ==========================================================
  // ENTITĂȚI FĂRĂ COLECȚIE ISTORICĂ
  // ==========================================================

  if (!kind) {
    test(`${name}: nu interoghează colecția istorică`, async () => {
      const f = fixture(config);

      await f.find(["A001"]);

      assert.equal(f.legacy.calls.length, 0);
    });

    continue;
  }

  // ==========================================================
  // ENTITĂȚI CU DATE ISTORICE
  // ==========================================================

  test(`${name}: utilizează filtrul istoric corect`, async () => {
    const f = fixture(config);

    await f.find(["A001"]);

    assert.equal(f.legacy.calls.length, 1);

    assert.deepEqual(f.legacy.calls[0].filter, {
      id: { $in: ["A001"] },
      kind,
    });
  });

  test(`${name}: păstrează aceeași proiecție pentru Legacy`, async () => {
    const f = fixture(config);

    await f.find(["A001"]);

    assert.deepEqual(
      f.current.calls[0].projection,
      f.legacy.calls[0].projection,
    );
  });

  test(`${name}: combină documentele actuale și istorice`, async () => {
    const f = fixture(
      config,
      [{ id: "A001", name: "Actual" }],
      [{ id: "A002", name: "Istoric" }],
    );

    const result = await f.find(["A001", "A002"]);

    assert.equal(result.length, 2);

    assert.deepEqual(Array.from(result, (item) => item.id).sort(), [
      "A001",
      "A002",
    ]);
  });

  test(`${name}: prioritizează documentele actuale`, async () => {
    const f = fixture(
      config,
      [{ id: "A001", name: "Actual" }],
      [{ id: "A001", name: "Istoric" }],
    );

    const result = await f.find(["A001"]);

    assert.equal(result.length, 1);
    assert.equal(result[0].name, "Actual");
  });
}
