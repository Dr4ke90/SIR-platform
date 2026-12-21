import assert from "node:assert/strict";
import { test } from "node:test";
import { loadModule } from "../helpers/loadModule.mjs";

// Configurăm mediul izolat pentru fiecare test.
function setup({
  user = { role: "admin" },
  equipment = { id: "CIT00001", type: "Laptop" },
  failLogs = false,
} = {}) {
  const calls = {
    equipment: 0,
    logs: 0,
    params: null,
  };

  // Încărcăm regulile reale de permisiuni.
  const policy = loadModule("src/features/permissions/policy.ts");

  const types = loadModule("src/features/logs/types/changeLog.type.ts");

  // Încărcăm validatorul real.
  const validator = loadModule(
    "src/features/logs/server/utils/validateChangeLogParams.ts",
    {
      "@/features/logs/types/changeLog.type": types,
    },
  );

  // Simulăm citirea echipamentului.
  const permissions = loadModule(
    "src/features/logs/server/permissions/changeLogPermissions.ts",
    {
      "server-only": {},

      "@/features/permissions/policy": policy,

      "@/features/equipment/server/services/equipmentService": {
        readEquipmentById: async () => {
          calls.equipment++;
          return equipment;
        },
      },
    },
  );

  // Încărcăm endpoint-ul cu serviciile externe simulate.
  const route = loadModule(
    "src/app/api/logs/[entityType]/[entityId]/route.ts",
    {
      "next/server": {
        NextResponse: Response,
      },

      "@/features/auth/server/session": {
        requireSession: async () => user ?? new Response(null, { status: 401 }),
      },

      "@/features/permissions/server/requirePermission": {
        forbidden: () => new Response(null, { status: 403 }),
      },

      "@/features/logs/server/utils/validateChangeLogParams": validator,

      "@/features/logs/server/permissions/changeLogPermissions": permissions,

      "@/features/logs/server/service/changeLogService": {
        getChangeLogs: async (params) => {
          calls.logs++;
          calls.params = params;

          if (failLogs) {
            throw new Error("Eroare internă simulată");
          }

          return {
            items: [],
            pagination: {
              page: params.page,
              pageSize: params.pageSize,
              total: 0,
              totalPages: 0,
              hasNextPage: false,
            },
          };
        },
      },
    },
  );

  // Construim cererea simulată către endpoint.
  async function request({
    entityType = "equipment",
    entityId = "CIT00001",
    query = "",
  } = {}) {
    return route.GET(
      {
        nextUrl: {
          searchParams: new URLSearchParams(query),
        },
      },
      {
        params: Promise.resolve({
          entityType,
          entityId,
        }),
      },
    );
  }

  return { request, calls };
}

// Autentificare.
test("Utilizatorul neautentificat este respins", async () => {
  const { request, calls } = setup({ user: null });

  const response = await request();

  assert.equal(response.status, 401);
  assert.equal(calls.equipment, 0);
  assert.equal(calls.logs, 0);
});

// Validarea entității.
test("Entitățile necunoscute sunt respinse", async () => {
  const { request, calls } = setup();

  const response = await request({
    entityType: "unknown",
  });

  assert.equal(response.status, 400);
  assert.equal(calls.equipment, 0);
  assert.equal(calls.logs, 0);
});

// Validarea identificatorului.
test("Identificatorii invalizi sunt respinși", async () => {
  const { request, calls } = setup();

  for (const entityId of ["", "   ", "A".repeat(101)]) {
    const response = await request({ entityId });

    assert.equal(response.status, 400);
  }

  assert.equal(calls.logs, 0);
  assert.equal(calls.equipment, 0);
});

// Validarea paginării.
test("Parametrii de paginare invalizi sunt respinși", async () => {
  const { request, calls } = setup();

  const queries = [
    "page=0",
    "page=-1",
    "page=abc",
    "page=1.5",
    "pageSize=0",
    "pageSize=101",
    "pageSize=-10",
    "pageSize=abc",
    "page=9007199254740991&pageSize=100",
  ];

  for (const query of queries) {
    const response = await request({ query });

    assert.equal(response.status, 400, query);
  }

  assert.equal(calls.equipment, 0);
  assert.equal(calls.logs, 0);
});

// Acces administrator.
test("Administratorul poate consulta istoricul", async () => {
  const { request, calls } = setup();

  const response = await request();

  assert.equal(response.status, 200);
  assert.equal(calls.logs, 1);
  assert.equal(calls.params.page, 1);
  assert.equal(calls.params.pageSize, 10);
  assert.equal(calls.params.entityType, "equipment");
});

// Acces utilizator fără permisiuni.
test("Lipsa permisiunilor împiedică citirea echipamentului", async () => {
  const { request, calls } = setup({
    user: {
      role: "user",
      rights: [],
    },
  });

  const response = await request();

  assert.equal(response.status, 403);
  assert.equal(calls.equipment, 0);
  assert.equal(calls.logs, 0);
});

// Verificăm separarea permisiunilor pentru inventar.
test("Echipamentele, tabletele și telefoanele au acces separat", async () => {
  const devices = [
    {
      id: "CIT00001",
      type: "Laptop",
      resource: "equipment",
    },
    {
      id: "CTB00001",
      type: "Tableta",
      resource: "tablets",
    },
    {
      id: "CTM00001",
      type: "Telefon",
      resource: "phones",
    },
  ];

  for (const device of devices) {
    for (const permission of devices) {
      const { request, calls } = setup({
        user: {
          role: "user",
          rights: [`${permission.resource}.view`],
        },
        equipment: device,
      });

      const response = await request({
        entityId: device.id,
      });

      const allowed = device.resource === permission.resource;

      assert.equal(response.status, allowed ? 200 : 403);

      assert.equal(calls.logs, allowed ? 1 : 0);
    }
  }
});

// Verificăm existența echipamentului.
test("Un echipament inexistent nu permite citirea logurilor", async () => {
  const { request, calls } = setup({
    equipment: null,
  });

  const response = await request();

  assert.equal(response.status, 403);
  assert.equal(calls.logs, 0);
});

// Entitățile neimplementate sunt refuzate implicit.
test("Entitățile fără reguli de acces sunt respinse", async () => {
  const { request, calls } = setup();

  const entities = [
    "employee",
    "project",
    "department",
    "location",
    "stockroom",
  ];

  for (const entityType of entities) {
    const response = await request({ entityType });

    assert.equal(response.status, 403);
  }

  assert.equal(calls.logs, 0);
});

// Verificăm transmiterea paginării către serviciu.
test("Paginarea personalizată este transmisă corect", async () => {
  const { request, calls } = setup();

  const response = await request({
    query: "page=3&pageSize=25",
  });

  assert.equal(response.status, 200);
  assert.equal(calls.params.page, 3);
  assert.equal(calls.params.pageSize, 25);

  const body = await response.json();

  assert.equal(body.data.pagination.page, 3);
  assert.equal(body.data.pagination.pageSize, 25);
});

// Verificăm protecția împotriva stocării în cache-ul HTTP.
test("Răspunsurile nu sunt stocate în cache-ul HTTP", async () => {
  const { request } = setup();

  const response = await request();

  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});

// Verificăm tratarea erorilor interne.
test("Erorile interne nu expun detalii tehnice", async () => {
  const { request } = setup({
    failLogs: true,
  });

  const response = await request();

  assert.equal(response.status, 500);

  const body = await response.json();

  assert.equal(body.error, "Istoricul modificărilor nu a putut fi încărcat.");
});
