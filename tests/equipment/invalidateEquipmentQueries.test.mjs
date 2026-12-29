import test from "node:test";
import assert from "node:assert/strict";

import { QueryClient, QueryObserver } from "@tanstack/react-query";

import { loadModule } from "../helpers/loadModule.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR
// ============================================================

// Încărcăm configurația reală a cheilor de cache.
const queryKeysModule = loadModule(
  "src/features/equipment/client/queries/equipmentQueryKeys.ts",
);

const { equipmentQueryKeys } = queryKeysModule;

// Încărcăm mecanismul real de invalidare selectivă.
const { invalidateEquipmentQueries } = loadModule(
  "src/features/equipment/client/queries/invalidateEquipmentQueries.ts",
  {
    "@/features/equipment/client/queries/equipmentQueryKeys": queryKeysModule,
  },
);

// ============================================================
// CONFIGURAȚIA TESTELOR
// ============================================================

// Construim un client independent pentru fiecare test.
function createClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        gcTime: Infinity,
      },
    },
  });
}

// Utilizatori sintetici pentru verificarea izolării cache-ului.
const userA = {
  id: "U001",
  role: "admin",
  rights: [],
};

const userB = {
  id: "U002",
  role: "user",
  rights: ["equipment.view"],
};

// Construim cheile utilizate în scenariile de testare.
function createKeys() {
  return {
    listPageOne: equipmentQueryKeys.list(userA, {
      page: 1,
      pageSize: 50,
    }),

    listPageTwo: equipmentQueryKeys.list(userA, {
      page: 2,
      pageSize: 50,
    }),

    filteredList: equipmentQueryKeys.list(userA, {
      page: 1,
      pageSize: 50,
      filters: {
        ownerDepartmentId: "D001",
      },
    }),

    otherUserList: equipmentQueryKeys.list(userB, {
      page: 1,
      pageSize: 50,
    }),

    legacyList: equipmentQueryKeys.legacyList(userA),

    statistics: equipmentQueryKeys.statistics(userA),

    selection: equipmentQueryKeys.selection(userA, {
      criteria: {
        filters: {},
      },
      excludedIds: [],
      expectedCount: 10,
    }),

    detailOne: equipmentQueryKeys.detail(userA, "CIT0001"),

    detailTwo: equipmentQueryKeys.detail(userA, "CIT0002"),

    logOne: ["changeLogs", "equipment", "CIT0001", 10],

    logTwo: ["changeLogs", "equipment", "CIT0002", 10],

    employeeLog: ["changeLogs", "employee", "E001", 10],

    employees: ["employees"],

    projects: ["projects"],

    stockrooms: ["stockrooms"],
  };
}

// Populăm cache-ul cu date sintetice.
function createFixture() {
  const client = createClient();
  const keys = createKeys();

  for (const key of Object.values(keys)) {
    client.setQueryData(key, {
      value: "Test",
    });
  }

  return { client, keys };
}

// Verificăm dacă o interogare a fost invalidată.
function isInvalidated(client, key) {
  const state = client.getQueryState(key);

  assert.ok(state, "Interogarea trebuie să existe în cache.");

  return state.isInvalidated;
}

// ============================================================
// INVALIDĂRILE IMPLICITE
// ============================================================

test("Invalidează toate paginile inventarului", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.listPageOne), true);
  assert.equal(isInvalidated(client, keys.listPageTwo), true);
  assert.equal(isInvalidated(client, keys.filteredList), true);
});

test("Invalidează lista completă temporară", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.legacyList), true);
});

test("Invalidează selecțiile globale", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.selection), true);
});

test("Păstrează implicit statisticile inventarului", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.statistics), false);
});

test("Păstrează fișele individuale în lipsa identificatorilor", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.detailOne), false);
  assert.equal(isInvalidated(client, keys.detailTwo), false);
});

test("Păstrează istoricul în lipsa identificatorilor", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client);

  assert.equal(isInvalidated(client, keys.logOne), false);
  assert.equal(isInvalidated(client, keys.logTwo), false);
});

// ============================================================
// INVALIDAREA SELECTIVĂ
// ============================================================

test("Invalidează exclusiv fișa echipamentului modificat", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), false);
});

test("Invalidează exclusiv istoricul echipamentului modificat", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
  });

  assert.equal(isInvalidated(client, keys.logOne), true);
  assert.equal(isInvalidated(client, keys.logTwo), false);
});

test("Invalidează mai multe echipamente simultan", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001", "CIT0002"],
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), true);
  assert.equal(isInvalidated(client, keys.logOne), true);
  assert.equal(isInvalidated(client, keys.logTwo), true);
});

test("Normalizează identificatorii și elimină duplicatele", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: [" CIT0001 ", "CIT0001", "", "   "],
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), false);
});

test("Invalidează statisticile la solicitare", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    statistics: true,
  });

  assert.equal(isInvalidated(client, keys.statistics), true);
});

// ============================================================
// DEZACTIVAREA INVALIDĂRILOR
// ============================================================

test("Permite păstrarea listelor paginate", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    lists: false,
  });

  assert.equal(isInvalidated(client, keys.listPageOne), false);
  assert.equal(isInvalidated(client, keys.listPageTwo), false);
});

test("Permite păstrarea listei complete temporare", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    legacyList: false,
  });

  assert.equal(isInvalidated(client, keys.legacyList), false);
});

test("Permite păstrarea selecțiilor globale", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    selection: false,
  });

  assert.equal(isInvalidated(client, keys.selection), false);
});

test("Permite păstrarea fișelor individuale", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
    details: false,
  });

  assert.equal(isInvalidated(client, keys.detailOne), false);
  assert.equal(isInvalidated(client, keys.logOne), true);
});

test("Permite păstrarea istoricului modificărilor", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
    changeLogs: false,
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.logOne), false);
});

// ============================================================
// IZOLAREA MODULELOR
// ============================================================

test("Nu invalidează interogările celorlalte module", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
    statistics: true,
  });

  assert.equal(isInvalidated(client, keys.employees), false);
  assert.equal(isInvalidated(client, keys.projects), false);
  assert.equal(isInvalidated(client, keys.stockrooms), false);
  assert.equal(isInvalidated(client, keys.employeeLog), false);
});

test("Păstrează istoricul altor entități cu același ID", async () => {
  const { client } = createFixture();

  const key = ["changeLogs", "employee", "CIT0001", 10];

  client.setQueryData(key, { value: "Test" });

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
  });

  assert.equal(isInvalidated(client, key), false);
});

// ============================================================
// SEPARAREA CONTEXTELOR DE AUTORIZARE
// ============================================================

test("Utilizatorii diferiți au intrări independente în cache", () => {
  const client = createClient();
  const keys = createKeys();

  client.setQueryData(keys.listPageOne, ["A"]);
  client.setQueryData(keys.otherUserList, ["B"]);

  assert.deepEqual(client.getQueryData(keys.listPageOne), ["A"]);
  assert.deepEqual(client.getQueryData(keys.otherUserList), ["B"]);
});

test("Ordinea permisiunilor nu generează chei diferite", () => {
  const client = createClient();

  const firstUser = {
    ...userB,
    rights: ["equipment.view", "phones.view"],
  };

  const secondUser = {
    ...userB,
    rights: ["phones.view", "equipment.view"],
  };

  const firstKey = equipmentQueryKeys.statistics(firstUser);
  const secondKey = equipmentQueryKeys.statistics(secondUser);

  client.setQueryData(firstKey, { total: 100 });

  assert.deepEqual(client.getQueryData(secondKey), { total: 100 });
});

test("Modificarea permisiunilor generează un context separat", () => {
  const client = createClient();

  const firstKey = equipmentQueryKeys.statistics(userB);

  const secondKey = equipmentQueryKeys.statistics({
    ...userB,
    rights: ["equipment.view", "phones.view"],
  });

  client.setQueryData(firstKey, { total: 100 });

  assert.equal(client.getQueryData(secondKey), undefined);
});

// ============================================================
// REÎNCĂRCAREA INTEROGĂRILOR ACTIVE
// ============================================================

test("Reîncarcă doar interogările active afectate", async () => {
  const client = createClient();
  const keys = createKeys();

  let activeRequests = 0;
  let inactiveRequests = 0;

  // Simulăm o pagină activă cu o funcție locală.
  const activeOptions = {
    queryKey: keys.listPageOne,
    queryFn: async () => {
      activeRequests++;
      return ["Pagina 1"];
    },
  };

  // Simulăm o pagină încărcată anterior.
  const inactiveOptions = {
    queryKey: keys.listPageTwo,
    queryFn: async () => {
      inactiveRequests++;
      return ["Pagina 2"];
    },
  };

  await client.fetchQuery(activeOptions);
  await client.fetchQuery(inactiveOptions);

  // Menținem exclusiv prima pagină activă.
  const observer = new QueryObserver(client, activeOptions);
  const unsubscribe = observer.subscribe(() => {});

  try {
    await invalidateEquipmentQueries(client);

    assert.equal(activeRequests, 2);
    assert.equal(inactiveRequests, 1);

    // Pagina inactivă rămâne marcată pentru reîncărcare.
    assert.equal(isInvalidated(client, keys.listPageTwo), true);
  } finally {
    unsubscribe();
    client.clear();
  }
});

// ============================================================
// OPERAȚIUNI ÎN MASĂ
// ============================================================

test("Invalidează selectiv 500 de echipamente", async () => {
  const client = createClient();

  const ids = Array.from({ length: 500 }, (_, index) => `CIT${index + 1}`);

  for (const id of ids) {
    client.setQueryData(equipmentQueryKeys.detail(userA, id), { id });
  }

  // Adăugăm un echipament care nu face parte din lot.
  const untouchedKey = equipmentQueryKeys.detail(userA, "CIT9999");

  client.setQueryData(untouchedKey, {
    id: "CIT9999",
  });

  await invalidateEquipmentQueries(client, {
    equipmentIds: ids,
  });

  for (const id of ids) {
    assert.equal(
      isInvalidated(client, equipmentQueryKeys.detail(userA, id)),
      true,
    );
  }

  assert.equal(isInvalidated(client, untouchedKey), false);
});

// ============================================================
// INVALIDAREA TUTUROR FIȘELOR INDIVIDUALE
// ============================================================

test("Invalidează toate fișele individuale fără identificatori", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    allDetails: true,
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), true);
});

test("Invalidează toate fișele indiferent de identificatorii furnizați", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
    allDetails: true,
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), true);
});

test("Dezactivarea fișelor are prioritate asupra allDetails", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    equipmentIds: ["CIT0001"],
    details: false,
    allDetails: true,
  });

  assert.equal(isInvalidated(client, keys.detailOne), false);
  assert.equal(isInvalidated(client, keys.detailTwo), false);
});

test("Invalidarea tuturor fișelor păstrează statisticile și logurile", async () => {
  const { client, keys } = createFixture();

  await invalidateEquipmentQueries(client, {
    allDetails: true,
  });

  assert.equal(isInvalidated(client, keys.statistics), false);
  assert.equal(isInvalidated(client, keys.logOne), false);
  assert.equal(isInvalidated(client, keys.logTwo), false);
});

test("Invalidează fișele din toate contextele de autorizare", async () => {
  const { client, keys } = createFixture();

  // Adăugăm aceeași fișă pentru un alt utilizator.
  const otherUserDetail = equipmentQueryKeys.detail(userB, "CIT0001");

  client.setQueryData(otherUserDetail, {
    value: "Test",
  });

  await invalidateEquipmentQueries(client, {
    allDetails: true,
  });

  assert.equal(isInvalidated(client, keys.detailOne), true);
  assert.equal(isInvalidated(client, keys.detailTwo), true);
  assert.equal(isInvalidated(client, otherUserDetail), true);
});
