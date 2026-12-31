import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { createAdminActor } from "../fixtures/movementParticipantFixtures.mjs";

// ============================================================
// DATE SINTETICE
// ============================================================

const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const { MovementError } = movementError;

function createInput() {
  return {
    type: "handover",

    source: {
      stockroomId: "G001",
    },

    destination: {
      employeeId: "E0001",
      projectId: "PJ0001",
    },

    items: [
      {
        equipmentId: "CIT0001",
        assignmentMode: "mobile",
        condition: "Bun",
      },
    ],

    notes: "Observație test",
  };
}

// Construim o cerere HTTP locală.
function createRequest(body = createInput()) {
  return new Request("http://localhost/api/movements", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

// ============================================================
// ÎNCĂRCAREA ENDPOINT-ULUI
// ============================================================

function createRoute({
  authResponse = null,
  validationError = null,
  serviceError = null,
} = {}) {
  const actor = createAdminActor({
    name: "Operator Test",
  });

  const calls = {
    permissions: [],
    validation: [],
    creation: [],
  };

  const route = loadModule("src/app/api/movements/route.ts", {
    // Dependențele endpoint-ului GET.
    // Nu sunt utilizate în testele pentru POST.
    "@/features/movements/server/validators/validateMovementQuery": {
      validateMovementQuery() {
        throw new Error("Apel GET neașteptat.");
      },
    },

    "@/features/movements/server/services/movementList.service": {
      async getMovementList() {
        throw new Error("Apel GET neașteptat.");
      },
    },
    "@/features/permissions/server/requirePermission": {
      async requirePermission(resource, action) {
        calls.permissions.push({ resource, action });

        return authResponse ?? actor;
      },
    },

    "@/features/movements/server/validators/validateMovementPayload": {
      validateMovementPayload(body) {
        calls.validation.push(body);

        if (validationError) {
          throw validationError;
        }

        return body;
      },
    },

    "@/features/movements/server/services/createHandover.service": {
      async createHandover(input, user) {
        calls.creation.push({ input, user });

        if (serviceError) {
          throw serviceError;
        }

        return {
          id: "P0001",
          type: "handover",
          date: new Date("2026-01-15T10:00:00.000Z"),
          operationId: "operation-test-001",
          equipmentCount: input.items.length,
        };
      },
    },

    "@/features/movements/server/errors/MovementError": movementError,
  });

  return {
    ...route,
    actor,
    calls,
  };
}

// ============================================================
// AUTENTIFICARE ȘI PERMISIUNI
// ============================================================

test("Verifică permisiunea de creare a predărilor", async () => {
  const route = createRoute();

  await route.POST(createRequest());

  assert.deepEqual(route.calls.permissions, [
    {
      resource: "handovers",
      action: "create",
    },
  ]);
});

for (const status of [401, 403]) {
  test(`Respinge accesul cu statusul ${status} înaintea procesării`, async () => {
    const authResponse = Response.json(
      { error: "Acces interzis." },
      { status },
    );

    const route = createRoute({ authResponse });

    const response = await route.POST(createRequest());

    assert.equal(response.status, status);
    assert.equal(response, authResponse);
    assert.equal(route.calls.validation.length, 0);
    assert.equal(route.calls.creation.length, 0);
  });
}

// ============================================================
// CREAREA DOCUMENTULUI
// ============================================================

test("Returnează 201 la crearea procesului-verbal", async () => {
  const route = createRoute();

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(result.id, "P0001");
  assert.equal(result.type, "handover");
  assert.equal(result.equipmentCount, 1);
  assert.equal(result.operationId, "operation-test-001");

  assert.equal(route.calls.creation.length, 1);
});

test("Transmite operatorul autentificat către serviciu", async () => {
  const route = createRoute();

  await route.POST(createRequest());

  assert.equal(route.calls.creation[0].user, route.actor);
});

test("Transmite cererea către validator", async () => {
  const route = createRoute();
  const input = createInput();

  await route.POST(createRequest(input));

  assert.equal(route.calls.validation.length, 1);

  assert.deepEqual(route.calls.validation[0], input);
});

test("Dezactivează memorarea răspunsului în cache", async () => {
  const route = createRoute();

  const response = await route.POST(createRequest());

  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("Serializează corect data documentului", async () => {
  const route = createRoute();

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.equal(result.date, "2026-01-15T10:00:00.000Z");
});

// ============================================================
// VALIDAREA CERERILOR
// ============================================================

test("Respinge o cerere JSON invalidă", async () => {
  const route = createRoute();

  const request = new Request("http://localhost/api/movements", {
    method: "POST",
    body: "{invalid-json",
  });

  const response = await route.POST(request);
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(typeof result.error, "string");

  assert.equal(route.calls.validation.length, 0);
  assert.equal(route.calls.creation.length, 0);
});

test("Returnează câmpul afectat de o eroare de validare", async () => {
  const route = createRoute({
    validationError: new MovementError(
      "Selectează primitorul.",
      400,
      "destination.employeeId",
    ),
  });

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.error, "Selectează primitorul.");
  assert.equal(result.field, "destination.employeeId");

  assert.equal(route.calls.creation.length, 0);
});

// ============================================================
// TIPURI DE MIȘCARE NEIMPLEMENTATE
// ============================================================

for (const type of [
  "return",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
]) {
  test(`Respinge temporar salvarea pentru ${type}`, async () => {
    const route = createRoute();

    const input = {
      ...createInput(),
      type,
    };

    const response = await route.POST(createRequest(input));
    const result = await response.json();

    assert.equal(response.status, 501);
    assert.equal(result.field, "type");
    assert.equal(route.calls.creation.length, 0);
  });
}

// ============================================================
// ERORI DE BUSINESS
// ============================================================

for (const status of [400, 403, 404, 409]) {
  test(`Propagă eroarea de business cu statusul ${status}`, async () => {
    const route = createRoute({
      serviceError: new MovementError("Operațiune nepermisă.", status, "items"),
    });

    const response = await route.POST(createRequest());
    const result = await response.json();

    assert.equal(response.status, status);
    assert.equal(result.error, "Operațiune nepermisă.");
    assert.equal(result.field, "items");
  });
}

// ============================================================
// PROTECȚIA INFORMAȚIILOR INTERNE
// ============================================================

test("Ascunde detaliile erorilor interne", async () => {
  const route = createRoute({
    serviceError: new Error("INTERNAL_DATABASE_ERROR"),
  });

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.equal(response.status, 500);

  assert.deepEqual(result, {
    error: "Procesul-verbal nu a putut fi salvat.",
  });
});

test("Ascunde detaliile erorilor MovementError de server", async () => {
  const route = createRoute({
    serviceError: new MovementError(
      "INTERNAL_TRANSACTION_ERROR",
      500,
      "internalField",
    ),
  });

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.equal(response.status, 500);

  assert.deepEqual(result, {
    error: "Procesul-verbal nu a putut fi salvat.",
  });
});

test("Răspunsul de succes conține doar proprietățile așteptate", async () => {
  const route = createRoute();

  const response = await route.POST(createRequest());
  const result = await response.json();

  assert.deepEqual(Object.keys(result).sort(), [
    "date",
    "equipmentCount",
    "id",
    "operationId",
    "type",
  ]);
});
