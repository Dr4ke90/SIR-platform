import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { loadEquipmentQueryValidators } from "../helpers/loadEquipmentQueryValidators.mjs";

// Încărcăm validatorii reali și politica de acces.
const validators = loadEquipmentQueryValidators();

const policy = loadModule("src/features/permissions/policy.ts");

const { EquipmentQueryError } = validators;

const admin = { role: "admin" };

// ============================================================
// CONFIGURAREA ENDPOINT-URILOR SIMULATE
// ============================================================

function fixture({ session = admin, result = {}, error = null } = {}) {
  const calls = {
    permission: [],
    list: [],
    statistics: [],
    selection: [],
  };
  // Utilizăm Response.json din Node pentru simularea NextResponse.
  const handlerModule = loadModule(
    "src/features/equipment/server/handlers/handleEquipmentQuery.ts",
    {
      "next/server": {
        NextResponse: Response,
      },

      "@/features/permissions/policy": policy,

      "@/features/equipment/server/errors/EquipmentQueryError": validators,

      "@/features/permissions/server/requirePermission": {
        async requirePermission(resource, action) {
          calls.permission.push({ resource, action });
          return session;
        },
      },
    },
  );

  // Încărcăm ruta reală pentru lista paginată.
  const listRoute = loadModule("src/app/api/equipment/list/route.ts", {
    "@/features/equipment/server/handlers/handleEquipmentQuery": handlerModule,

    "@/features/equipment/server/validators/validateEquipmentQuery": validators,

    "@/features/equipment/server/services/equipmentListService": {
      async readEquipmentList(user, query) {
        calls.list.push({ user, query });

        if (error) throw error;

        return result;
      },
    },
  });

  // Încărcăm ruta reală pentru statistici.
  const statisticsRoute = loadModule(
    "src/app/api/equipment/statistics/route.ts",
    {
      "@/features/equipment/server/handlers/handleEquipmentQuery":
        handlerModule,

      "@/features/equipment/server/services/equipmentStatisticsService": {
        async readEquipmentStatistics(user) {
          calls.statistics.push(user);

          if (error) throw error;

          return result;
        },
      },
    },
  );

  // Încărcăm ruta reală pentru rezolvarea selecției globale.
  const selectionRoute = loadModule(
    "src/app/api/equipment/resolve-selection/route.ts",
    {
      "@/features/equipment/server/handlers/handleEquipmentQuery":
        handlerModule,

      "@/features/equipment/server/errors/EquipmentQueryError": validators,

      // Simulăm serviciul fără accesarea bazei de date.
      "@/features/equipment/server/services/equipmentSelectionService": {
        async resolveEquipmentSelection(user, body) {
          calls.selection.push({ user, body });

          if (error) throw error;

          return result;
        },
      },
    },
  );

  return {
    calls,

    list: (params = "") =>
      listRoute.GET({
        nextUrl: {
          searchParams: new URLSearchParams(params),
        },
      }),

    statistics: () => statisticsRoute.GET(),

    // Simulăm o cerere POST cu un corp JSON.
    selection: (body = {}) =>
      selectionRoute.POST({
        async json() {
          return body;
        },
      }),

    // Permitem simularea cererilor invalide.
    selectionRequest: (request) => selectionRoute.POST(request),
  };
}

// ============================================================
// AUTENTIFICARE ȘI AUTORIZARE
// ============================================================

for (const route of ["list", "statistics"]) {
  for (const status of [401, 403]) {
    test(`${route}: oprește cererea cu status ${status}`, async () => {
      const session = Response.json(
        { error: "Acces restricționat" },
        { status },
      );

      const f = fixture({ session });

      const response = await f[route]();

      assert.equal(response.status, status);
      assert.equal(response, session);

      assert.equal(f.calls.list.length, 0);
      assert.equal(f.calls.statistics.length, 0);
    });
  }

  test(`${route}: verifică permisiunea de vizualizare`, async () => {
    const f = fixture();

    await f[route]();

    assert.equal(f.calls.permission.length, 1);
    assert.equal(f.calls.permission[0].action, "view");

    assert.deepEqual(f.calls.permission[0].resource, policy.inventory);
  });

  test(`${route}: dezactivează cache-ul HTTP`, async () => {
    const f = fixture();

    const response = await f[route]();

    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  });
}

// ============================================================
// LISTA PAGINATĂ
// ============================================================

test("Lista returnează rezultatul paginat", async () => {
  const result = {
    data: [{ id: "TEST001" }],
    page: 1,
    pageSize: 25,
    total: 15000,
    totalPages: 600,
  };

  const f = fixture({ result });

  const response = await f.list();

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(f.calls.list.length, 1);
});

test("Lista transmite parametrii validați serviciului", async () => {
  const f = fixture();

  await f.list("page=2&pageSize=25&sortBy=model&sortDirection=asc&search=Test");

  const { user, query } = f.calls.list[0];

  assert.equal(user, admin);
  assert.equal(query.page, 2);
  assert.equal(query.pageSize, 25);
  assert.equal(query.sortBy, "model");
  assert.equal(query.sortDirection, "asc");
  assert.equal(query.search, "Test");
});

for (const params of [
  "page=0",
  "page=-1",
  "pageSize=0",
  "pageSize=99999",
  "sortBy=unknown",
  "sortDirection=invalid",
  "page=1&page=2",
  "unknown=value",
]) {
  test(`Lista respinge parametrii invalizi: ${params}`, async () => {
    const f = fixture();

    const response = await f.list(params);

    assert.equal(response.status, 400);
    assert.equal(f.calls.list.length, 0);
  });
}

test("Autorizarea se execută înaintea validării parametrilor", async () => {
  const f = fixture({
    session: Response.json({}, { status: 401 }),
  });

  const response = await f.list("page=-1");

  assert.equal(response.status, 401);
  assert.equal(f.calls.list.length, 0);
});

// ============================================================
// STATISTICI
// ============================================================

test("Statisticile returnează rezultatul serviciului", async () => {
  const result = {
    total: 15000,
    statuses: {},
    groups: {},
  };

  const f = fixture({ result });

  const response = await f.statistics();

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(f.calls.statistics.length, 1);
  assert.equal(f.calls.statistics[0], admin);
  assert.equal(f.calls.list.length, 0);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const route of ["list", "statistics"]) {
  test(`${route}: returnează erorile controlate`, async () => {
    const f = fixture({
      error: new EquipmentQueryError("Operațiune nepermisă.", 403, "sortBy"),
    });

    const response = await f[route]();

    assert.equal(response.status, 403);

    assert.deepEqual(await response.json(), {
      error: "Operațiune nepermisă.",
      field: "sortBy",
    });
  });

  test(`${route}: protejează detaliile erorilor interne`, async () => {
    const f = fixture({
      error: new Error("DETALIU_INTERN_SIMULAT"),
    });

    const response = await f[route]();

    assert.equal(response.status, 500);

    const body = await response.text();

    assert.equal(body.includes("DETALIU_INTERN_SIMULAT"), false);

    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  });
}

// ============================================================
// REZOLVAREA SELECȚIEI GLOBALE
// ============================================================

// Construim o cerere sintetică validă.
function createSelectionPayload() {
  return {
    criteria: {
      search: "Laptop",
      filters: {
        group: "sisteme",
        stockStatus: "Disponibil",
      },
    },
    excludedIds: ["CIT0003"],
    expectedCount: 2,
  };
}

// ============================================================
// AUTENTIFICARE ȘI AUTORIZARE
// ============================================================

for (const status of [401, 403]) {
  test(`selection: oprește cererea cu status ${status}`, async () => {
    const session = Response.json({ error: "Acces restricționat" }, { status });

    const f = fixture({ session });

    const response = await f.selection();

    assert.equal(response.status, status);
    assert.equal(f.calls.selection.length, 0);
  });
}

test("selection: verifică permisiunea de vizualizare a inventarului", async () => {
  const f = fixture();

  await f.selection(createSelectionPayload());

  assert.equal(f.calls.permission.length, 1);
  assert.equal(f.calls.permission[0].action, "view");

  assert.deepEqual(f.calls.permission[0].resource, policy.inventory);
});

test("selection: respinge utilizatorii obișnuiți", async () => {
  const f = fixture({
    session: {
      role: "user",
    },
  });

  const response = await f.selection(createSelectionPayload());

  assert.equal(response.status, 403);
  assert.equal(f.calls.selection.length, 0);
});

test("selection: verifică accesul înainte de citirea corpului cererii", async () => {
  const f = fixture({
    session: {
      role: "user",
    },
  });

  let bodyRead = false;

  const response = await f.selectionRequest({
    async json() {
      bodyRead = true;
      return {};
    },
  });

  assert.equal(response.status, 403);
  assert.equal(bodyRead, false);
  assert.equal(f.calls.selection.length, 0);
});

// ============================================================
// VALIDAREA CERERII
// ============================================================

test("selection: respinge corpul JSON invalid", async () => {
  const f = fixture();

  const response = await f.selectionRequest({
    async json() {
      throw new SyntaxError("Invalid JSON");
    },
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.error, /JSON/);
  assert.equal(f.calls.selection.length, 0);
});

test("selection: transmite serviciului utilizatorul autentificat și cererea", async () => {
  const f = fixture();

  const payload = createSelectionPayload();

  await f.selection(payload);

  assert.equal(f.calls.selection.length, 1);

  const { user, body } = f.calls.selection[0];

  assert.equal(user, admin);
  assert.deepEqual(body, payload);
});

test("selection: identitatea transmisă de client nu înlocuiește sesiunea", async () => {
  const f = fixture();

  await f.selection({
    ...createSelectionPayload(),
    user: {
      role: "user",
    },
  });

  assert.equal(f.calls.selection[0].user, admin);
});

// ============================================================
// RĂSPUNSUL ENDPOINT-ULUI
// ============================================================

test("selection: returnează rezultatul serviciului", async () => {
  const result = {
    equipmentIds: ["CIT0001", "CIT0002"],
    selectedCount: 2,
    eligibility: {
      canAssignStockroom: true,
      canSetAssignmentMode: false,
    },
  };

  const f = fixture({ result });

  const response = await f.selection(createSelectionPayload());

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, result);

  assert.equal(f.calls.selection.length, 1);
  assert.equal(f.calls.list.length, 0);
  assert.equal(f.calls.statistics.length, 0);
});

test("selection: dezactivează memorarea răspunsului în cache-ul HTTP", async () => {
  const f = fixture();

  const response = await f.selection(createSelectionPayload());

  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const status of [400, 403, 409]) {
  test(`selection: transmite eroarea controlată ${status}`, async () => {
    const f = fixture({
      error: new EquipmentQueryError(
        "Eroare controlată",
        status,
        "expectedCount",
      ),
    });

    const response = await f.selection(createSelectionPayload());

    const body = await response.json();

    assert.equal(response.status, status);
    assert.equal(body.error, "Eroare controlată");
    assert.equal(body.field, "expectedCount");
  });
}

test("selection: protejează detaliile erorilor interne", async () => {
  const f = fixture({
    error: new Error("Detalii interne de test"),
  });

  const response = await f.selection(createSelectionPayload());

  const body = await response.json();

  assert.equal(response.status, 500);

  assert.equal(body.error, "Rezolvarea selecției de echipamente a eșuat.");

  assert.doesNotMatch(body.error, /Detalii interne de test/);

  assert.equal(Object.hasOwn(body, "stack"), false);
});

test("selection: dezactivează cache-ul inclusiv pentru erorile interne", async () => {
  const f = fixture({
    error: new Error("Eroare simulată"),
  });

  const response = await f.selection(createSelectionPayload());

  assert.equal(response.status, 500);

  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});
