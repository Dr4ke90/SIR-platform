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

  return {
    calls,

    list: (params = "") =>
      listRoute.GET({
        nextUrl: {
          searchParams: new URLSearchParams(params),
        },
      }),

    statistics: () => statisticsRoute.GET(),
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
