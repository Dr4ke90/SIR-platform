import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR REALE
// ============================================================

const policyModule = loadModule("src/features/permissions/policy.ts");

const categoriesModule = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

const filtersModule = loadModule(
  "src/features/equipment/constants/equipmentFilters.ts",
  {
    "./equipmentCategorys": categoriesModule,
    "@/features/permissions/policy": policyModule,
  },
);

const permissionFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPermissionFilter.ts",
  {
    "@/features/permissions/policy": policyModule,
  },
);

const statisticsModule = loadModule(
  "src/features/equipment/server/utils/buildEquipmentStatistics.ts",
);

const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const { EquipmentQueryError } = errorModule;
const { EQUIPMENT_GROUPS } = filtersModule;
const { buildEquipmentPermissionFilter } = permissionFilterModule;

// ============================================================
// CONFIGURAREA REPOSITORY-ULUI SIMULAT
// ============================================================

function fixture(records = []) {
  const calls = [];

  const { readEquipmentStatistics } = loadModule(
    "src/features/equipment/server/services/equipmentStatisticsService.ts",
    {
      "@/features/equipment/constants/equipmentFilters": filtersModule,

      "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

      "@/features/equipment/server/filters/buildEquipmentPermissionFilter":
        permissionFilterModule,

      "../utils/buildEquipmentStatistics": statisticsModule,

      "@/features/equipment/server/repositories/equipmentRepo": {
        async getEquipmentStatistics(filter) {
          calls.push(structuredClone(filter));

          if (records instanceof Error) {
            throw records;
          }

          return records;
        },
      },
    },
  );

  return {
    calls,
    read: readEquipmentStatistics,
  };
}

// Construim utilizatori sintetici cu drepturi explicite.
function createUser(rights = []) {
  return {
    role: "user",
    rights,
  };
}

const admin = {
  role: "admin",
};

// Rezultate sintetice ale agregării MongoDB.
const records = [
  { group: "sisteme", status: "Disponibil", count: 100 },
  { group: "periferice", status: "Atribuit", count: 200 },
  { group: "tablete", status: "Disponibil", count: 40 },
  { group: "telefoane", status: "Defect", count: 10 },
];

// ============================================================
// ADMINISTRATOR
// ============================================================

test("Administratorul primește statisticile întregului inventar", async () => {
  const f = fixture(records);

  const result = await f.read(admin);

  assert.equal(result.total, 350);
  assert.equal(result.statuses.Disponibil, 140);
  assert.equal(result.statuses.Atribuit, 200);
  assert.equal(result.statuses.Defect, 10);
});

test("Administratorul primește toate grupurile configurate", async () => {
  const f = fixture();

  const result = await f.read(admin);

  assert.equal(Object.keys(result.groups).length, EQUIPMENT_GROUPS.length);
});

test("Administratorul utilizează un filtru de acces gol", async () => {
  const f = fixture();

  await f.read(admin);

  assert.deepEqual(f.calls, [{}]);
});

// ============================================================
// ACCES RESTRICȚIONAT
// ============================================================

test("Respinge utilizatorul fără acces la inventar", async () => {
  const f = fixture();

  await assert.rejects(f.read(createUser()), (error) => {
    assert.ok(error instanceof EquipmentQueryError);
    assert.equal(error.statusCode, 403);

    return true;
  });

  assert.equal(f.calls.length, 0);
});

test("Permisiunile din alte module nu permit accesul la statistici", async () => {
  const f = fixture();

  const user = createUser(["employees.view", "projects.view"]);

  await assert.rejects(f.read(user), EquipmentQueryError);

  assert.equal(f.calls.length, 0);
});

test("Dreptul de editare fără vizualizare nu permite accesul", async () => {
  const f = fixture();

  const user = createUser(["equipment.edit"]);

  await assert.rejects(f.read(user), EquipmentQueryError);

  assert.equal(f.calls.length, 0);
});

// ============================================================
// PERMISIUNI INDIVIDUALE
// ============================================================

test("Utilizatorul cu acces la tablete vede exclusiv tabletele", async () => {
  const f = fixture(records);

  const result = await f.read(createUser(["tablets.view"]));

  assert.equal(result.total, 40);
  assert.equal(result.groups.tablete.total, 40);

  assert.deepEqual(Object.keys(result.groups), ["tablete"]);
});

test("Utilizatorul cu acces la telefoane vede exclusiv telefoanele", async () => {
  const f = fixture(records);

  const result = await f.read(createUser(["phones.view"]));

  assert.equal(result.total, 10);
  assert.equal(result.groups.telefoane.total, 10);

  assert.deepEqual(Object.keys(result.groups), ["telefoane"]);
});

test("Accesul la echipamente generale exclude telefoanele și tabletele", async () => {
  const f = fixture(records);

  const result = await f.read(createUser(["equipment.view"]));

  assert.equal(result.total, 300);

  assert.equal(Object.hasOwn(result.groups, "telefoane"), false);

  assert.equal(Object.hasOwn(result.groups, "tablete"), false);
});

test("Permite accesul simultan la telefoane și tablete", async () => {
  const f = fixture(records);

  const result = await f.read(createUser(["phones.view", "tablets.view"]));

  assert.equal(result.total, 50);

  assert.deepEqual(Object.keys(result.groups).sort(), ["tablete", "telefoane"]);
});

test("Utilizatorul cu toate permisiunile vede inventarul complet", async () => {
  const f = fixture(records);

  const result = await f.read(
    createUser(["equipment.view", "phones.view", "tablets.view"]),
  );

  assert.equal(result.total, 350);
  assert.equal(Object.keys(result.groups).length, EQUIPMENT_GROUPS.length);
});

// ============================================================
// TRANSMITEREA FILTRELOR DE ACCES
// ============================================================

const permissionCases = [
  ["equipment.view"],
  ["tablets.view"],
  ["phones.view"],
  ["equipment.view", "tablets.view"],
  ["equipment.view", "phones.view"],
  ["phones.view", "tablets.view"],
  ["equipment.view", "phones.view", "tablets.view"],
];

for (const rights of permissionCases) {
  test(`Transmite filtrul corect pentru ${rights.join(", ")}`, async () => {
    const f = fixture();

    const user = createUser(rights);

    await f.read(user);

    const expected = structuredClone(buildEquipmentPermissionFilter(user));

    assert.equal(f.calls.length, 1);
    assert.deepEqual(f.calls[0], expected);
  });
}

// ============================================================
// STATISTICI ȘI PERFORMANȚĂ
// ============================================================

test("Execută o singură agregare pentru toate statisticile", async () => {
  const f = fixture(records);

  await f.read(admin);

  assert.equal(f.calls.length, 1);
});

test("Returnează contoare zero pentru inventarul gol", async () => {
  const f = fixture([]);

  const result = await f.read(admin);

  assert.equal(result.total, 0);

  for (const count of Object.values(result.statuses)) {
    assert.equal(count, 0);
  }

  for (const group of Object.values(result.groups)) {
    assert.equal(group.total, 0);
  }
});

test("Păstrează echipamentele fără categorie în totalul general", async () => {
  const f = fixture([
    {
      group: null,
      status: "Neclasificat",
      count: 15,
    },
  ]);

  const result = await f.read(admin);

  assert.equal(result.total, 15);
  assert.equal(result.statuses.Neclasificat, 15);
});

test("Statisticile unor solicitări diferite sunt independente", async () => {
  const f = fixture(records);

  const first = await f.read(admin);

  const second = await f.read(createUser(["tablets.view"]));

  assert.equal(first.total, 350);
  assert.equal(second.total, 40);

  assert.notEqual(first.groups, second.groups);
  assert.notEqual(first.statuses, second.statuses);
});

// ============================================================
// PROPAGAREA ERORILOR
// ============================================================

test("Propagă erorile repository-ului", async () => {
  const error = new Error("Eroare simulată MongoDB");

  const f = fixture(error);

  await assert.rejects(
    f.read(admin),
    (receivedError) => receivedError === error,
  );

  assert.equal(f.calls.length, 1);
});
