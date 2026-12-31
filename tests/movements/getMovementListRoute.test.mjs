import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { loadMovementValidators } from "../helpers/loadMovementValidators.mjs";

import { loadMovementRepository } from "../helpers/loadMovementRepository.mjs";

// ============================================================
// CONFIGURAREA DEPENDENȚELOR
// ============================================================

const validators = loadMovementValidators();

const policy = loadModule("src/features/permissions/policy.ts");

// Încărcăm regulile comune de acces la documente.
const movementAccess = loadModule(
  "src/features/movements/server/utils/getAllowedMovementTypes.ts",
  {
    "@/features/permissions/policy": policy,
    "@/features/movements/server/errors/MovementError": validators,
  },
);

// Construim un utilizator sintetic cu permisiuni configurabile.
function createActor(rights = []) {
  return {
    id: "U0001",
    role: "user",
    rights,
  };
}

// Simulăm proprietatea nextUrl utilizată de NextRequest.
function createRequest(params = {}) {
  const nextUrl = new URL("http://localhost/api/movements");

  for (const [key, value] of Object.entries(params)) {
    nextUrl.searchParams.set(key, String(value));
  }

  return { nextUrl };
}

// Încărcăm endpoint-ul împreună cu serviciul real de listare
// și repository-ul care utilizează un model simulat.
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

  const listService = loadModule(
    "src/features/movements/server/services/movementList.service.ts",
    {
      "@/features/movements/server/utils/getAllowedMovementTypes":
        movementAccess,

      "@/features/movements/server/repositories/movement.repository":
        repository,

      "@/features/movements/server/errors/MovementError": validators,
    },
  );

  const route = loadModule("src/app/api/movements/route.ts", {
    "@/features/permissions/server/requirePermission": {
      async requirePermission(resource, action) {
        permissions.push({ resource, action });

        return authResponse ?? actor;
      },
    },

    "@/features/movements/server/validators/validateMovementQuery": validators,

    "@/features/movements/server/services/movementList.service": listService,

    "@/features/movements/server/errors/MovementError": validators,

    // Dependențele endpoint-ului POST.
    "@/features/movements/server/validators/validateMovementPayload":
      validators,

    "@/features/movements/server/services/createHandover.service": {
      async createHandover() {
        throw new Error("Apel POST neașteptat.");
      },
    },
  });

  return {
    ...route,
    repository,
    permissions,
  };
}

// Extragem filtrul MongoDB construit de repository.
function getMatchFilter(route) {
  const pipeline = route.repository.calls.aggregate[0].pipeline;

  return structuredClone(pipeline[0].$match);
}

// ============================================================
// AUTENTIFICARE ȘI PERMISIUNI
// ============================================================

test("Verifică drepturile de vizualizare a documentelor", async () => {
  const route = createRoute();

  await route.GET(createRequest());

  assert.equal(route.permissions.length, 1);

  assert.deepEqual(structuredClone(route.permissions[0]), {
    resource: ["handovers", "returns"],
    action: "view",
  });
});

for (const status of [401, 403]) {
  test(`Respinge accesul cu statusul ${status} înaintea citirii`, async () => {
    const route = createRoute({
      authResponse: Response.json({ error: "Acces interzis." }, { status }),
    });

    const response = await route.GET(createRequest());

    assert.equal(response.status, status);
    assert.equal(route.repository.calls.aggregate.length, 0);
  });
}

test("Administratorul poate vedea toate tipurile de mișcare", async () => {
  const route = createRoute();

  const response = await route.GET(createRequest());

  assert.equal(response.status, 200);

  const filter = getMatchFilter(route);

  assert.equal("type" in filter, false);
});

test("Utilizatorul cu acces la predări vede exclusiv predările", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view"]),
  });

  const response = await route.GET(createRequest());

  assert.equal(response.status, 200);

  assert.deepEqual(getMatchFilter(route).type, {
    $in: ["handover"],
  });
});

test("Utilizatorul cu acces la retururi vede exclusiv retururile", async () => {
  const route = createRoute({
    actor: createActor(["returns.view"]),
  });

  const response = await route.GET(createRequest());

  assert.equal(response.status, 200);

  assert.deepEqual(getMatchFilter(route).type, {
    $in: ["return"],
  });
});

test("Permite vizualizarea simultană a predărilor și retururilor", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view", "returns.view"]),
  });

  const response = await route.GET(createRequest());

  assert.equal(response.status, 200);

  assert.deepEqual(getMatchFilter(route).type, {
    $in: ["handover", "return"],
  });
});

test("Serviciul respinge utilizatorul fără permisiuni", async () => {
  const route = createRoute({
    actor: createActor(),
  });

  const response = await route.GET(createRequest());

  assert.equal(response.status, 403);
  assert.equal(route.repository.calls.aggregate.length, 0);
});

test("Respinge solicitarea explicită a retururilor neautorizate", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view"]),
  });

  const response = await route.GET(createRequest({ type: "return" }));

  const result = await response.json();

  assert.equal(response.status, 403);
  assert.equal(result.field, "type");
  assert.equal(route.repository.calls.aggregate.length, 0);
});

test("Limitează rezultatele la tipul autorizat solicitat", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view", "returns.view"]),
  });

  const response = await route.GET(createRequest({ type: "handover" }));

  assert.equal(response.status, 200);

  assert.deepEqual(getMatchFilter(route).type, {
    $in: ["handover"],
  });
});

// ============================================================
// TRANSFERURI REZERVATE ADMINISTRATORILOR
// ============================================================

for (const type of [
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
]) {
  test(`Respinge accesul utilizatorului obișnuit la ${type}`, async () => {
    const route = createRoute({
      actor: createActor(["handovers.view", "returns.view"]),
    });

    const response = await route.GET(createRequest({ type }));

    assert.equal(response.status, 403);
    assert.equal(route.repository.calls.aggregate.length, 0);
  });
}

// ============================================================
// PAGINARE ȘI REZULTATE
// ============================================================

test("Returnează o listă goală pentru colecția fără documente", async () => {
  const route = createRoute();

  const response = await route.GET(createRequest());
  const result = await response.json();

  assert.equal(response.status, 200);

  assert.deepEqual(result, {
    data: [],
    total: 0,
    page: 1,
    pageSize: 25,
    totalPages: 0,
  });
});

test("Returnează documentele și metadatele paginării", async () => {
  const route = createRoute({
    aggregateResult: [
      {
        data: [
          {
            id: "P0001",
            type: "handover",
            itemCount: 3,
          },
        ],

        metadata: [
          {
            total: 51,
          },
        ],
      },
    ],
  });

  const response = await route.GET(
    createRequest({
      page: 2,
      pageSize: 25,
    }),
  );

  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].id, "P0001");
  assert.equal(result.page, 2);
  assert.equal(result.pageSize, 25);
  assert.equal(result.total, 51);
  assert.equal(result.totalPages, 3);
});

test("Aplică restricțiile înainte de sortare și paginare", async () => {
  const route = createRoute({
    actor: createActor(["handovers.view"]),
  });

  await route.GET(createRequest());

  const pipeline = route.repository.calls.aggregate[0].pipeline;

  const matchIndex = pipeline.findIndex((stage) => "$match" in stage);

  const sortIndex = pipeline.findIndex((stage) => "$sort" in stage);

  const facetIndex = pipeline.findIndex((stage) => "$facet" in stage);

  assert.equal(matchIndex, 0);
  assert.ok(sortIndex > matchIndex);
  assert.ok(facetIndex > sortIndex);

  assert.deepEqual(structuredClone(pipeline[matchIndex].$match.type), {
    $in: ["handover"],
  });
});

test("Dezactivează memorarea răspunsului HTTP în cache", async () => {
  const route = createRoute();

  const response = await route.GET(createRequest());

  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

// ============================================================
// VALIDAREA PARAMETRILOR
// ============================================================

for (const params of [
  { page: 0 },
  { page: -1 },
  { pageSize: 0 },
  { pageSize: 101 },
  { type: "invalid" },
  { sortBy: "invalid" },
  { sortDirection: "invalid" },
  { unknownParameter: "test" },
]) {
  test(`Respinge interogarea invalidă ${JSON.stringify(params)}`, async () => {
    const route = createRoute();

    const response = await route.GET(createRequest(params));

    assert.equal(response.status, 400);
    assert.equal(route.repository.calls.aggregate.length, 0);
  });
}

test("Respinge parametrii duplicați", async () => {
  const route = createRoute();

  const request = createRequest({ page: 1 });

  request.nextUrl.searchParams.append("page", "2");

  const response = await route.GET(request);

  assert.equal(response.status, 400);
  assert.equal(route.repository.calls.aggregate.length, 0);
});

// ============================================================
// GESTIONAREA ERORILOR INTERNE
// ============================================================

test("Ascunde detaliile erorilor interne ale repository-ului", async () => {
  const route = createRoute({
    aggregateError: new Error("INTERNAL_DATABASE_ERROR"),
  });

  const response = await route.GET(createRequest());
  const result = await response.json();

  assert.equal(response.status, 500);

  assert.equal(result.error, "Procesele-verbale nu au putut fi încărcate.");

  assert.equal("stack" in result, false);
});
