import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm politica reală de autorizare.
const policy = loadModule("src/features/permissions/policy.ts");

const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const { EquipmentQueryError } = errorModule;

// Utilizăm implementarea reală de completare a listei.
const enrichmentModule = loadModule(
  "src/features/equipment/server/utils/enrichEquipmentList.ts",
);

// ============================================================
// CONFIGURAREA DEPENDENȚELOR SIMULATE
// ============================================================

const admin = { role: "admin" };

const defaultQuery = {
  page: 1,
  pageSize: 25,
  sortBy: "id",
  sortDirection: "desc",
};

function fixture({
  records = [],
  total = records.length,
  filter = {},
  error = null,
} = {}) {
  const calls = {
    filter: [],
    list: [],
    count: [],
    relations: [],
    lossStatuses: [],
  };

  const { readEquipmentList } = loadModule(
    "src/features/equipment/server/services/equipmentListService.ts",
    {
      "@/features/permissions/policy": policy,

      "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

      "@/features/equipment/server/utils/enrichEquipmentList": enrichmentModule,

      "@/features/equipment/server/services/buildEquipmentFilter": {
        async buildEquipmentFilter(user, query) {
          calls.filter.push({ user, query });
          return filter;
        },
      },

      "@/features/equipment/server/repositories/equipmentRepo": {
        async getEquipmentList(filter, page, pageSize, sorting) {
          calls.list.push(
            structuredClone({
              filter,
              page,
              pageSize,
              sorting,
            }),
          );

          if (error) throw error;

          return records;
        },

        async countEquipment(filter) {
          calls.count.push(structuredClone(filter));
          return total;
        },
      },

      "@/features/equipment/server/services/resolveEquipmentListRelations": {
        async resolveEquipmentListRelations(user, equipment) {
          calls.relations.push({ user, equipment });

          return {
            employees: new Map([["E001", "Angajat Test"]]),
            projects: new Map([["P001", "Proiect Test"]]),
            stockrooms: new Map(),
            departments: new Map(),
            locations: new Map(),
          };
        },
      },

      "@/features/equipment/server/services/resolveEquipmentLossStatuses": {
        async resolveEquipmentLossStatuses(equipment) {
          calls.lossStatuses.push(equipment);

          return new Map([["TEST001", "Disponibil"]]);
        },
      },
    },
  );

  return {
    calls,
    read: readEquipmentList,
  };
}

// ============================================================
// PAGINARE
// ============================================================

test("Returnează structura completă a rezultatului paginat", async () => {
  const f = fixture();

  const result = await f.read(admin, defaultQuery);

  assert.deepEqual(structuredClone(result), {
    data: [],
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
  });
});

for (const [total, pageSize, expected] of [
  [0, 25, 0],
  [1, 25, 1],
  [25, 25, 1],
  [26, 25, 2],
  [818, 25, 33],
  [15000, 25, 600],
  [15000, 50, 300],
  [15000, 100, 150],
]) {
  test(`Calculează paginile pentru ${total} articole și dimensiunea ${pageSize}`, async () => {
    const f = fixture({ total });

    const result = await f.read(admin, {
      ...defaultQuery,
      pageSize,
    });

    assert.equal(result.totalPages, expected);
    assert.equal(result.total, total);
  });
}

test("Transmite pagina și dimensiunea către repository", async () => {
  const f = fixture();

  await f.read(admin, {
    ...defaultQuery,
    page: 5,
    pageSize: 50,
  });

  assert.equal(f.calls.list[0].page, 5);
  assert.equal(f.calls.list[0].pageSize, 50);
});

test("Păstrează totalul real pentru o pagină depășită", async () => {
  const f = fixture({ total: 40 });

  const result = await f.read(admin, {
    ...defaultQuery,
    page: 10,
  });

  assert.equal(result.page, 10);
  assert.equal(result.total, 40);
  assert.equal(result.totalPages, 2);
  assert.equal(result.data.length, 0);
});

// ============================================================
// FILTRARE ȘI SORTARE
// ============================================================

test("Utilizează același filtru pentru rezultate și total", async () => {
  const filter = {
    ownerDepartmentId: "D001",
    stockStatus: "Disponibil",
  };

  const f = fixture({ filter });

  await f.read(admin, defaultQuery);

  assert.deepEqual(f.calls.list[0].filter, filter);
  assert.deepEqual(f.calls.count[0], filter);
});

test("Transmite sortarea solicitată către repository", async () => {
  const f = fixture();

  await f.read(admin, {
    ...defaultQuery,
    sortBy: "stockStatus",
    sortDirection: "asc",
  });

  assert.deepEqual(f.calls.list[0].sorting, {
    sortBy: "stockStatus",
    sortDirection: "asc",
  });
});

test("Evită interogările pentru filtre fără rezultate posibile", async () => {
  const f = fixture({ filter: null });

  const result = await f.read(admin, defaultQuery);

  assert.equal(result.total, 0);
  assert.equal(f.calls.list.length, 0);
  assert.equal(f.calls.count.length, 0);
  assert.equal(f.calls.relations.length, 0);
  assert.equal(f.calls.lossStatuses.length, 0);
});

// ============================================================
// PERMISIUNI DE SORTARE
// ============================================================

for (const [field, permission] of [
  ["custodianName", "employees.view"],
  ["projectName", "projects.view"],
]) {
  test(`Respinge sortarea neautorizată după ${field}`, async () => {
    const f = fixture();

    const user = {
      role: "user",
      rights: ["equipment.view"],
    };

    await assert.rejects(
      f.read(user, {
        ...defaultQuery,
        sortBy: field,
      }),
      (error) => {
        assert.ok(error instanceof EquipmentQueryError);
        assert.equal(error.statusCode, 403);
        assert.equal(error.field, "sortBy");
        return true;
      },
    );

    assert.equal(f.calls.filter.length, 0);
    assert.equal(f.calls.list.length, 0);
    assert.equal(f.calls.count.length, 0);
  });

  test(`Permite sortarea autorizată după ${field}`, async () => {
    const f = fixture();

    const user = {
      role: "user",
      rights: ["equipment.view", permission],
    };

    await f.read(user, {
      ...defaultQuery,
      sortBy: field,
    });

    assert.equal(f.calls.list.length, 1);
  });
}

// ============================================================
// ÎNCĂRCAREA RELAȚIILOR
// ============================================================

test("Nu încarcă relații pentru o pagină goală", async () => {
  const f = fixture();

  await f.read(admin, defaultQuery);

  assert.equal(f.calls.relations.length, 0);
  assert.equal(f.calls.lossStatuses.length, 0);
});

test("Încarcă relații exclusiv pentru pagina curentă", async () => {
  const records = [{ id: "TEST001" }, { id: "TEST002" }];

  const f = fixture({
    records,
    total: 15000,
  });

  await f.read(admin, defaultQuery);

  assert.equal(f.calls.relations.length, 1);
  assert.equal(f.calls.lossStatuses.length, 1);

  assert.equal(f.calls.relations[0].equipment.length, 2);
});

test("Completează responsabilul și proiectul", async () => {
  const f = fixture({
    records: [
      {
        id: "TEST001",
        custodianId: "E001",
        projectId: "P001",
      },
    ],
  });

  const result = await f.read(admin, defaultQuery);

  assert.equal(result.data[0].custodianName, "Angajat Test");

  assert.equal(result.data[0].projectName, "Proiect Test");
});

test("Completează statusul anterior pierderii", async () => {
  const f = fixture({
    records: [
      {
        id: "TEST001",
        stockStatus: "Pierdut",
      },
    ],
  });

  const result = await f.read(admin, defaultQuery);

  assert.equal(result.data[0].statusBeforeLoss, "Disponibil");
});

test("Propagă erorile repository-ului", async () => {
  const error = new Error("Eroare simulată");

  const f = fixture({ error });

  await assert.rejects(
    f.read(admin, defaultQuery),
    (receivedError) => receivedError === error,
  );
});
