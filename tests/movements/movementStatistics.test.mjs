import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { loadMovementRepository } from "../helpers/loadMovementRepository.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR
// ============================================================

const policy = loadModule("src/features/permissions/policy.ts");

const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const movementAccess = loadModule(
  "src/features/movements/server/utils/getAllowedMovementTypes.ts",
  {
    "@/features/permissions/policy": policy,
    "@/features/movements/server/errors/MovementError": movementError,
  },
);

const statisticsBuilder = loadModule(
  "src/features/movements/server/utils/buildMovementStatistics.ts",
);

const { buildMovementStatistics } = statisticsBuilder;

// ============================================================
// DATE SINTETICE
// ============================================================

const rows = [
  { _id: "handover", total: 557 },
  { _id: "return", total: 167 },
  { _id: "employeeTransfer", total: 12 },
  { _id: "stockroomTransfer", total: 5 },
  { _id: "locationTransfer", total: 2 },
  { _id: "projectTransfer", total: 3 },
  { _id: "responsibilityTransfer", total: 8 },
];

const emptyStatistics = {
  total: 0,
  handovers: 0,
  returns: 0,
  transfers: 0,
  responsibilityTransfers: 0,
};

function createActor(rights = []) {
  return {
    id: "U0001",
    role: "user",
    rights,
  };
}

// Încărcăm serviciul și endpoint-ul cu repository simulat.
function createRoute({
  actor = {
    id: "U0001",
    role: "admin",
    rights: [],
  },
  authResponse = null,
  aggregateResult = [],
  aggregateError = null,
} = {}) {
  const repository = loadMovementRepository({
    aggregateResult,
    aggregateError,
  });

  const permissions = [];

  const statisticsService = loadModule(
    "src/features/movements/server/services/movementStatistics.service.ts",
    {
      "@/features/movements/server/repositories/movement.repository":
        repository,

      "@/features/movements/server/utils/getAllowedMovementTypes":
        movementAccess,

      "@/features/movements/server/utils/buildMovementStatistics":
        statisticsBuilder,
    },
  );

  const route = loadModule("src/app/api/movements/statistics/route.ts", {
    "@/features/permissions/server/requirePermission": {
      async requirePermission(resource, action) {
        permissions.push({ resource, action });

        return authResponse ?? actor;
      },
    },

    "@/features/movements/server/services/movementStatistics.service":
      statisticsService,

    "@/features/movements/server/errors/MovementError": movementError,
  });

  return {
    ...route,
    repository,
    permissions,
  };
}

// ============================================================
// CALCULAREA STATISTICILOR
// ============================================================

test("Returnează toate statisticile cu valoarea zero", () => {
  const result = buildMovementStatistics([]);

  assert.deepEqual(structuredClone(result), emptyStatistics);
});

test("Calculează totalul proceselor-verbale", () => {
  const result = buildMovementStatistics(rows);

  assert.equal(result.total, 754);
});

test("Calculează numărul predărilor", () => {
  const result = buildMovementStatistics(rows);

  assert.equal(result.handovers, 557);
});

test("Calculează numărul retururilor", () => {
  const result = buildMovementStatistics(rows);

  assert.equal(result.returns, 167);
});

test("Grupează toate cele patru tipuri de transfer", () => {
  const result = buildMovementStatistics(rows);

  assert.equal(result.transfers, 22);
});

test("Calculează separat schimbările de responsabil", () => {
  const result = buildMovementStatistics(rows);

  assert.equal(result.responsibilityTransfers, 8);
});

test("Acceptă rezultate care conțin exclusiv predări", () => {
  const result = buildMovementStatistics([{ _id: "handover", total: 25 }]);

  assert.deepEqual(structuredClone(result), {
    ...emptyStatistics,
    total: 25,
    handovers: 25,
  });
});

test("Nu modifică rezultatele originale ale agregării", () => {
  const original = structuredClone(rows);

  buildMovementStatistics(rows);

  assert.deepEqual(rows, original);
});

test("Ignoră tipurile necunoscute de documente", () => {
  const result = buildMovementStatistics([{ _id: "unknown", total: 100 }]);

  assert.deepEqual(structuredClone(result), emptyStatistics);
});

// ============================================================
// AGREGAREA MONGODB
// ============================================================

test("Administratorul agregă toate documentele fără restricții", async () => {
  const route = createRoute();

  await route.GET();

  const pipeline = route.repository.calls.aggregate[0].pipeline;

  assert.deepEqual(structuredClone(pipeline), [
    {
      $group: {
        _id: "$type",
        total: { $sum: 1 },
      },
    },
  ]);
});

test("Aplică restricțiile de acces înainte de agregare", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view"]),
  });

  await route.GET();

  const pipeline = route.repository.calls.aggregate[0].pipeline;

  assert.deepEqual(structuredClone(pipeline), [
    {
      $match: {
        type: {
          $in: ["handover"],
        },
      },
    },
    {
      $group: {
        _id: "$type",
        total: { $sum: 1 },
      },
    },
  ]);
});

test("Restricționează statisticile la retururi", async () => {
  const route = createRoute({
    actor: createActor(["returns.view"]),
  });

  await route.GET();

  const pipeline = route.repository.calls.aggregate[0].pipeline;

  assert.deepEqual(structuredClone(pipeline[0].$match.type), {
    $in: ["return"],
  });
});

test("Permite statisticile pentru predări și retururi", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view", "returns.view"]),
  });

  await route.GET();

  const pipeline = route.repository.calls.aggregate[0].pipeline;

  assert.deepEqual(structuredClone(pipeline[0].$match.type), {
    $in: ["handover", "return"],
  });
});

test("Nu execută agregarea pentru o listă goală de permisiuni", async () => {
  const repository = loadMovementRepository();

  const result = await repository.getMovementStatistics([]);

  assert.equal(result.length, 0);
  assert.equal(repository.calls.aggregate.length, 0);
});

test("Execută o singură agregare pentru toate statisticile", async () => {
  const route = createRoute({
    aggregateResult: rows,
  });

  await route.GET();

  assert.equal(route.repository.calls.aggregate.length, 1);
});

// ============================================================
// AUTORIZAREA ENDPOINT-ULUI
// ============================================================

test("Verifică permisiunile de vizualizare", async () => {
  const route = createRoute();

  await route.GET();

  assert.deepEqual(structuredClone(route.permissions[0]), {
    resource: ["handovers", "returns"],
    action: "view",
  });
});

for (const status of [401, 403]) {
  test(`Respinge accesul cu statusul ${status}`, async () => {
    const route = createRoute({
      authResponse: Response.json({ error: "Acces interzis." }, { status }),
    });

    const response = await route.GET();

    assert.equal(response.status, status);
    assert.equal(route.repository.calls.aggregate.length, 0);
  });
}

test("Serviciul respinge utilizatorul fără permisiuni", async () => {
  const route = createRoute({
    actor: createActor(),
  });

  const response = await route.GET();

  assert.equal(response.status, 403);
  assert.equal(route.repository.calls.aggregate.length, 0);
});

// ============================================================
// RĂSPUNSUL API
// ============================================================

test("Returnează statisticile complete pentru administrator", async () => {
  const route = createRoute({
    aggregateResult: rows,
  });

  const response = await route.GET();
  const result = await response.json();

  assert.equal(response.status, 200);

  assert.deepEqual(result, {
    total: 754,
    handovers: 557,
    returns: 167,
    transfers: 22,
    responsibilityTransfers: 8,
  });
});

test("Returnează zero pentru o colecție goală", async () => {
  const route = createRoute();

  const response = await route.GET();
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(result, emptyStatistics);
});

test("Dezactivează memorarea răspunsului HTTP în cache", async () => {
  const route = createRoute();

  const response = await route.GET();

  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("Ascunde detaliile erorilor interne", async () => {
  const route = createRoute({
    aggregateError: new Error("INTERNAL_DATABASE_ERROR"),
  });

  const response = await route.GET();
  const result = await response.json();

  assert.equal(response.status, 500);

  assert.deepEqual(result, {
    error: "Statisticile mișcărilor nu au putut fi încărcate.",
  });
});
