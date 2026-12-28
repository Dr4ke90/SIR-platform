import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createFindModel } from "../helpers/createFindModel.mjs";

// Pregătim modelele simulate pentru gestiunile actuale
// și gestiunile existente în colecția istorică.
function fixture(currentRecords = [], legacyRecords = []) {
  const current = createFindModel(currentRecords);
  const legacy = createFindModel(legacyRecords);

  const { getStockroomPlacements } = loadModule(
    "src/features/stockrooms/server/repositories/stockroomRepo.ts",
    {
      "../models/stockroom.model": {
        __esModule: true,
        default: current.model,
      },

      "@/infrastructure/database/legacyUnit.model": {
        __esModule: true,
        default: legacy.model,
      },

      "@/shared/server/repositories/findEntitiesByIds": {
        findEntitiesByIds() {
          throw new Error(
            "Căutarea după identificatori nu este așteptată în acest test.",
          );
        },
      },

      "@/shared/server/repositories/findEntityIdsByName": {
        findEntityIdsByName() {
          throw new Error(
            "Căutarea după denumire nu este necesară în acest test.",
          );
        },
      },
    },
  );

  return {
    current,
    legacy,

    async getPlacements() {
      return structuredClone(await getStockroomPlacements());
    },
  };
}

// Date sintetice utilizate pentru verificarea rezultatelor.
const roomA = {
  id: "G001",
  name: "Gestiune A",
  departmentId: "D001",
  locationId: "L001",
};

const roomB = {
  id: "G002",
  name: "Gestiune B",
  departmentId: "D002",
  locationId: "L002",
};

// ============================================================
// CONSTRUIREA INTEROGĂRILOR
// ============================================================

test("Citește gestiunile din colecția actuală", async () => {
  const f = fixture();

  await f.getPlacements();

  assert.deepEqual(f.current.calls[0].filter, {});
});

test("Limitează colecția istorică la gestiuni", async () => {
  const f = fixture();

  await f.getPlacements();

  assert.deepEqual(f.legacy.calls[0].filter, {
    kind: "stockrooms",
  });
});

// ============================================================
// PROIECȚIA MINIMALĂ
// ============================================================

test("Solicită exclusiv proprietățile necesare filtrării", async () => {
  const f = fixture();

  await f.getPlacements();

  const projection = {
    _id: 0,
    id: 1,
    name: 1,
    departmentId: 1,
    locationId: 1,
  };

  assert.deepEqual(f.current.calls[0].projection, projection);
  assert.deepEqual(f.legacy.calls[0].projection, projection);
});

// Verificăm excluderea proprietăților inutile pentru filtrare.
for (const field of ["history", "managerId", "accountId", "authorized"]) {
  test(`Nu solicită proprietatea ${field}`, async () => {
    const f = fixture();

    await f.getPlacements();

    assert.equal(Object.hasOwn(f.current.calls[0].projection, field), false);

    assert.equal(Object.hasOwn(f.legacy.calls[0].projection, field), false);
  });
}

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Utilizează lean pentru ambele colecții", async () => {
  const f = fixture();

  await f.getPlacements();

  assert.equal(f.current.calls[0].lean, true);
  assert.equal(f.legacy.calls[0].lean, true);
});

test("Execută o singură interogare pentru fiecare colecție", async () => {
  const f = fixture();

  await f.getPlacements();

  assert.equal(f.current.calls.length, 1);
  assert.equal(f.legacy.calls.length, 1);

  assert.equal(f.current.calls[0].exec, true);
  assert.equal(f.legacy.calls[0].exec, true);
});

// ============================================================
// COMBINAREA REZULTATELOR
// ============================================================

test("Returnează o listă goală când nu există gestiuni", async () => {
  const f = fixture();

  const result = await f.getPlacements();

  assert.deepEqual(result, []);
});

test("Returnează gestiunile din colecția actuală", async () => {
  const f = fixture([roomA]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [roomA]);
});

test("Returnează gestiunile din colecția istorică", async () => {
  const f = fixture([], [roomB]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [roomB]);
});

test("Combină gestiunile din ambele colecții", async () => {
  const f = fixture([roomA], [roomB]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [roomA, roomB]);
});

test("Ordonează gestiunile după denumire", async () => {
  const f = fixture([roomB], [roomA]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [roomA, roomB]);
});

// ============================================================
// COMPATIBILITATEA CU DATELE ISTORICE
// ============================================================

test("Păstrează gestiunile fără departament", async () => {
  const room = {
    id: "G003",
    name: "Gestiune istorică",
    locationId: "L001",
  };

  const f = fixture([], [room]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [room]);
});

test("Păstrează gestiunile fără locație", async () => {
  const room = {
    id: "G004",
    name: "Gestiune istorică",
    departmentId: "D001",
  };

  const f = fixture([], [room]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [room]);
});

test("Păstrează gestiunile cu departament și locație null", async () => {
  const room = {
    id: "G005",
    name: "Gestiune istorică",
    departmentId: null,
    locationId: null,
  };

  const f = fixture([], [room]);

  const result = await f.getPlacements();

  assert.deepEqual(result, [room]);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const source of ["current", "legacy"]) {
  test(`Propagă erorile colecției ${source}`, async () => {
    const f = fixture();

    f[source].model.find = () => ({
      lean() {
        return this;
      },

      async exec() {
        throw new Error("Eroare simulată");
      },
    });

    await assert.rejects(f.getPlacements(), /Eroare simulată/);
  });
}
