import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import { loadModule } from "../helpers/loadModule.mjs";

// Generăm o înregistrare fictivă pentru testare.
function createLog(overrides = {}) {
  return {
    id: randomUUID(),
    operationId: randomUUID(),
    entityType: "equipment",
    entityId: "CIT00001",
    userId: "U00001",
    modifiedAt: new Date("2026-01-10T10:00:00.000Z"),
    changes: [
      {
        field: "model",
        oldValue: "Model A",
        newValue: "Model B",
      },
    ],
    ...overrides,
  };
}

// Configurăm serviciul cu repository-uri simulate.
function setup({
  logs = [],
  total = logs.length,
  authors = [],
} = {}) {
  // Monitorizăm apelurile către repository-uri.
  const calls = {
    logs: [],
    count: [],
    authors: [],
  };

  const service = loadModule(
    "src/features/logs/server/service/changeLogService.ts",
    {
      "node:crypto": { randomUUID },

      "@/features/logs/server/repo/changeLogRepo": {
        getChangeLogsByEntity: async (...params) => {
          calls.logs.push(params);
          return logs;
        },

        countChangeLogsByEntity: async (...params) => {
          calls.count.push(params);
          return total;
        },
      },

      "@/features/users/server/repositories/usersRepo": {
        getUserNamesByIds: async (ids) => {
          calls.authors.push([...ids]);
          return authors;
        },
      },
    },
  );

  // Parametrii impliciți ai unei cereri.
  function getLogs(overrides = {}) {
    return service.getChangeLogs({
      entityType: "equipment",
      entityId: "CIT00001",
      page: 1,
      pageSize: 10,
      ...overrides,
    });
  }

  return { getLogs, calls };
}

// Verificăm rezultatul pentru un istoric gol.
test("Istoricul gol returnează o listă goală", async () => {
  const { getLogs } = setup();

  const result = await getLogs();

  assert.equal(result.items.length, 0);
  assert.equal(result.pagination.total, 0);
  assert.equal(result.pagination.totalPages, 0);
  assert.equal(result.pagination.hasNextPage, false);
});

// Verificăm identificarea autorului.
test("Numele autorului este asociat modificării", async () => {
  const { getLogs } = setup({
    logs: [createLog()],
    authors: [
      {
        id: "U00001",
        name: "Operator Test",
      },
    ],
  });

  const result = await getLogs();

  assert.equal(result.items[0].authorName, "Operator Test");
});

// Verificăm comportamentul pentru un cont inexistent.
test("Autorul inexistent este returnat ca null", async () => {
  const { getLogs } = setup({
    logs: [createLog()],
    authors: [],
  });

  const result = await getLogs();

  assert.equal(result.items[0].authorName, null);
});

// Verificăm eliminarea identificatorilor duplicați.
test("Autorii sunt căutați o singură dată, fără duplicate", async () => {
  const { getLogs, calls } = setup({
    logs: [
      createLog({ userId: "U00001" }),
      createLog({ userId: "U00001" }),
      createLog({ userId: "U00002" }),
      createLog({ userId: "U00002" }),
    ],
  });

  await getLogs();

  assert.equal(calls.authors.length, 1);

  assert.deepEqual(calls.authors[0], [
    "U00001",
    "U00002",
  ]);
});

// Verificăm calcularea numărului total de pagini.
test("Paginarea este calculată corect", async () => {
  const { getLogs } = setup({
    total: 37,
  });

  const result = await getLogs({
    page: 2,
    pageSize: 10,
  });

  assert.equal(result.pagination.page, 2);
  assert.equal(result.pagination.pageSize, 10);
  assert.equal(result.pagination.total, 37);
  assert.equal(result.pagination.totalPages, 4);
  assert.equal(result.pagination.hasNextPage, true);
});

// Verificăm ultima pagină.
test("Ultima pagină nu permite încărcarea altor rezultate", async () => {
  const { getLogs } = setup({
    total: 37,
  });

  const result = await getLogs({
    page: 4,
    pageSize: 10,
  });

  assert.equal(result.pagination.hasNextPage, false);
});

// Verificăm conversia datei pentru răspunsul API.
test("Data modificării este convertită în format ISO", async () => {
  const { getLogs } = setup({
    logs: [createLog()],
  });

  const result = await getLogs();

  assert.equal(
    result.items[0].modifiedAt,
    "2026-01-10T10:00:00.000Z",
  );
});

// Verificăm proprietățile și valorile modificate.
test("Valorile anterioare și cele noi sunt păstrate", async () => {
  const { getLogs } = setup({
    logs: [createLog()],
  });

  const result = await getLogs();

  const change = result.items[0].changes[0];

  assert.equal(change.field, "model");
  assert.equal(change.oldValue, "Model A");
  assert.equal(change.newValue, "Model B");
});

// Verificăm păstrarea valorilor speciale.
test("Valorile null, false și zero sunt păstrate", async () => {
  const { getLogs } = setup({
    logs: [
      createLog({
        changes: [
          {
            field: "price",
            oldValue: null,
            newValue: 0,
          },
          {
            field: "active",
            oldValue: true,
            newValue: false,
          },
        ],
      }),
    ],
  });

  const result = await getLogs();

  assert.equal(result.items[0].changes[0].oldValue, null);
  assert.equal(result.items[0].changes[0].newValue, 0);
  assert.equal(result.items[0].changes[1].newValue, false);
});

// Verificăm eliminarea câmpurilor interne din răspuns.
test("Răspunsul exclude proprietățile interne ale documentului", async () => {
  const { getLogs } = setup({
    logs: [
      createLog({
        _id: "internal-id",
        __v: 1,
        internalField: "test",
      }),
    ],
  });

  const result = await getLogs();

  const item = result.items[0];

  assert.equal("_id" in item, false);
  assert.equal("__v" in item, false);
  assert.equal("userId" in item, false);
  assert.equal("entityId" in item, false);
  assert.equal("entityType" in item, false);
  assert.equal("internalField" in item, false);
});

// Verificăm parametrii transmiși repository-ului.
test("Repository-ul primește parametrii corecți", async () => {
  const { getLogs, calls } = setup();

  await getLogs({
    entityType: "equipment",
    entityId: "CIT00002",
    page: 3,
    pageSize: 20,
  });

  assert.deepEqual(calls.logs[0], [
    "equipment",
    "CIT00002",
    3,
    20,
  ]);

  assert.deepEqual(calls.count[0], [
    "equipment",
    "CIT00002",
  ]);
});

// Verificăm validarea înaintea accesării repository-ului.
test("Paginarea invalidă este respinsă înaintea citirii", async () => {
  const { getLogs, calls } = setup();

  await assert.rejects(getLogs({ page: 0 }), RangeError);

  await assert.rejects(getLogs({ page: -1 }), RangeError);

  await assert.rejects(getLogs({ pageSize: 0 }), RangeError);

  await assert.rejects(getLogs({ pageSize: 101 }), RangeError);

  assert.equal(calls.logs.length, 0);
  assert.equal(calls.count.length, 0);
  assert.equal(calls.authors.length, 0);
});