import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm configurația reală de paginare.
const paginationConstants = loadModule(
  "src/shared/constants/pagination.constants.ts",
);

const { MAX_PAGE_SIZE } = paginationConstants;

// Încărcăm proiecția minimală utilizată de inventar.
const projectionModule = loadModule(
  "src/features/equipment/server/projections/equipmentListProjection.ts",
);

// Încărcăm configurațiile reale pentru sortare.
const queryConstants = loadModule(
  "src/features/equipment/constants/equipmentQuery.constants.ts",
);

const sortConstants = loadModule(
  "src/features/equipment/constants/equipmentSort.constants.ts",
);

const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

// Încărcăm constructorul real pentru sortarea directă.
const directSortModule = loadModule(
  "src/features/equipment/server/sorting/buildEquipmentDirectSort.ts",
  {
    "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,
  },
);

// Simulăm modelul Mongoose și memorăm operațiile executate.
function fixture(records = [], total = 0) {
  const calls = {
    find: [],
    count: [],
  };

  const EquipmentModel = {
    find(filter, projection) {
      const call = {
        filter: structuredClone(filter),
        projection: structuredClone(projection),
        operations: [],
      };

      calls.find.push(call);

      return {
        collation(value) {
          call.collation = structuredClone(value);
          call.operations.push("collation");
          return this;
        },

        sort(value) {
          call.sort = structuredClone(value);
          call.operations.push("sort");
          return this;
        },

        skip(value) {
          call.skip = value;
          call.operations.push("skip");
          return this;
        },

        limit(value) {
          call.limit = value;
          call.operations.push("limit");
          return this;
        },

        lean() {
          call.lean = true;
          call.operations.push("lean");
          return this;
        },

        async exec() {
          call.operations.push("exec");

          if (records instanceof Error) {
            throw records;
          }

          return records;
        },
      };
    },

    countDocuments(filter) {
      const call = {
        filter: structuredClone(filter),
      };

      calls.count.push(call);

      return {
        collation(value) {
          call.collation = structuredClone(value);
          return this;
        },

        async exec() {
          call.exec = true;

          if (total instanceof Error) {
            throw total;
          }

          return total;
        },
      };
    },
  };

  // Încărcăm repository-ul cu modelul simulat.
  const repository = loadModule(
    "src/features/equipment/server/repositories/equipmentRepo.ts",
    {
      "@/features/equipment/server/models/equipmentBaseSchema": {
        __esModule: true,
        default: EquipmentModel,
      },

      "@/features/equipment/server/registries/discriminatorsMap": {
        __esModule: true,
        default: {},
      },

      "@/shared/constants/pagination.constants": paginationConstants,

      "@/features/equipment/server/projections/equipmentListProjection":
        projectionModule,

      "@/features/equipment/server/sorting/buildEquipmentDirectSort":
        directSortModule,
    },
  );

  return {
    calls,
    getList: repository.getEquipmentList,
    count: repository.countEquipment,
  };
}

// ============================================================
// PROIECȚIA MINIMALĂ
// ============================================================

test("Utilizează proiecția configurată pentru inventar", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.deepEqual(
    f.calls.find[0].projection,
    structuredClone(projectionModule.equipmentListProjection),
  );
});

test("Exclude identificatorul intern MongoDB", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.equal(f.calls.find[0].projection._id, 0);
});

for (const field of [
  "notes",
  "logs",
  "stockHistory",
  "config",
  "price",
  "createdBy",
  "updatedBy",
]) {
  test(`Nu solicită proprietatea ${field} în lista paginată`, async () => {
    const f = fixture();

    await f.getList({}, 1, 50);

    assert.equal(Object.hasOwn(f.calls.find[0].projection, field), false);
  });
}

// ============================================================
// SORTAREA DINAMICĂ
// ============================================================

test("Aplică sortarea implicită după ID", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.deepEqual(f.calls.find[0].sort, {
    id: -1,
    _id: -1,
  });
});

for (const field of ["id", "type", "model", "series"]) {
  for (const direction of ["asc", "desc"]) {
    test(`Sortează după ${field} în direcția ${direction}`, async () => {
      const f = fixture();

      await f.getList({}, 1, 50, {
        sortBy: field,
        sortDirection: direction,
      });

      const expected = direction === "asc" ? 1 : -1;

      assert.deepEqual(f.calls.find[0].sort, {
        [field]: expected,
        _id: expected,
      });
    });
  }
}

test("Păstrează ordonarea numerică naturală", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.deepEqual(f.calls.find[0].collation, {
    locale: "en",
    numericOrdering: true,
  });
});

// ============================================================
// PAGINAREA
// ============================================================

const paginationCases = [
  { page: 1, size: 50, skip: 0 },
  { page: 2, size: 50, skip: 50 },
  { page: 3, size: 100, skip: 200 },
  { page: 10, size: 25, skip: 225 },
  { page: 300, size: 50, skip: 14950 },
];

for (const { page, size, skip } of paginationCases) {
  test(`Calculează corect pagina ${page} cu ${size} articole`, async () => {
    const f = fixture();

    await f.getList({}, page, size);

    assert.equal(f.calls.find[0].skip, skip);
    assert.equal(f.calls.find[0].limit, size);
  });
}

test("Acceptă dimensiunea maximă configurată", async () => {
  const f = fixture();

  await f.getList({}, 1, MAX_PAGE_SIZE);

  assert.equal(f.calls.find[0].limit, MAX_PAGE_SIZE);
});

// ============================================================
// PARAMETRI DE PAGINARE INVALIZI
// ============================================================

for (const page of [0, -1, 1.5, NaN, Infinity]) {
  test(`Respinge pagina invalidă ${page}`, async () => {
    const f = fixture();

    await assert.rejects(
      f.getList({}, page, 50),
      /Numărul paginii este invalid/,
    );

    assert.equal(f.calls.find.length, 0);
  });
}

for (const size of [0, -1, 1.5, MAX_PAGE_SIZE + 1, NaN, Infinity]) {
  test(`Respinge dimensiunea invalidă ${size}`, async () => {
    const f = fixture();

    await assert.rejects(
      f.getList({}, 1, size),
      /Dimensiunea paginii este invalidă/,
    );

    assert.equal(f.calls.find.length, 0);
  });
}

test("Respinge depășirea limitei numerice pentru skip", async () => {
  const f = fixture();

  await assert.rejects(
    f.getList({}, Number.MAX_SAFE_INTEGER, 50),
    /Parametrii de paginare sunt invalizi/,
  );

  assert.equal(f.calls.find.length, 0);
});

// ============================================================
// PARAMETRI DE SORTARE INVALIZI
// ============================================================

for (const field of [
  "stockStatus",
  "assignmentMode",
  "custodianName",
  "projectName",
  "unknown",
]) {
  test(`Respinge sortarea directă după ${field}`, async () => {
    const f = fixture();

    await assert.rejects(
      f.getList({}, 1, 50, {
        sortBy: field,
        sortDirection: "asc",
      }),
      errorModule.EquipmentQueryError,
    );

    assert.equal(f.calls.find.length, 0);
  });
}

test("Respinge direcția invalidă înainte de interogare", async () => {
  const f = fixture();

  await assert.rejects(
    f.getList({}, 1, 50, {
      sortBy: "model",
      sortDirection: "invalid",
    }),
    errorModule.EquipmentQueryError,
  );

  assert.equal(f.calls.find.length, 0);
});

// ============================================================
// FILTRE ȘI PERMISIUNI
// ============================================================

test("Transmite integral filtrul primit către model", async () => {
  const f = fixture();

  const filter = {
    $and: [
      { type: "Laptop" },
      { stockStatus: "Disponibil" },
      { ownerDepartmentId: "D001" },
    ],
  };

  await f.getList(filter, 1, 50);

  assert.deepEqual(f.calls.find[0].filter, filter);
});

test("Păstrează restricțiile de acces la echipamente", async () => {
  const f = fixture();

  const filter = {
    $or: [
      { type: "Telefon" },
      { category: "Telefoane" },
      { id: { $regex: "^CTM" } },
    ],
  };

  await f.getList(filter, 2, 50, {
    sortBy: "model",
    sortDirection: "asc",
  });

  assert.deepEqual(f.calls.find[0].filter, filter);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRII
// ============================================================

test("Utilizează lean pentru lista echipamentelor", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.equal(f.calls.find[0].lean, true);
});

test("Execută o singură interogare pentru pagina solicitată", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.equal(f.calls.find.length, 1);
  assert.equal(f.calls.count.length, 0);
});

test("Construiește lanțul de interogare în ordinea stabilită", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);

  assert.deepEqual(f.calls.find[0].operations, [
    "collation",
    "sort",
    "skip",
    "limit",
    "lean",
    "exec",
  ]);
});

test("Returnează echipamentele primite de la model", async () => {
  const records = [
    { id: "CIT001", model: "Model A" },
    { id: "CIT002", model: "Model B" },
  ];

  const f = fixture(records);

  const result = await f.getList({}, 1, 50);

  assert.deepEqual(result, records);
});

// ============================================================
// NUMĂRAREA ECHIPAMENTELOR
// ============================================================

test("Returnează numărul total de echipamente", async () => {
  const f = fixture([], 15000);

  assert.equal(await f.count({}), 15000);
});

test("Returnează zero când nu există rezultate", async () => {
  const f = fixture([], 0);

  assert.equal(await f.count({}), 0);
});

test("Utilizează același filtru pentru listă și numărare", async () => {
  const f = fixture();

  const filter = {
    type: "Laptop",
    stockStatus: "Disponibil",
  };

  await f.getList(filter, 1, 50);
  await f.count(filter);

  assert.deepEqual(f.calls.find[0].filter, f.calls.count[0].filter);
});

test("Utilizează aceeași collation pentru listă și numărare", async () => {
  const f = fixture();

  await f.getList({}, 1, 50);
  await f.count({});

  assert.deepEqual(f.calls.find[0].collation, f.calls.count[0].collation);
});

test("Numărarea nu încarcă documentele echipamentelor", async () => {
  const f = fixture([], 15000);

  await f.count({});

  assert.equal(f.calls.find.length, 0);
  assert.equal(f.calls.count.length, 1);
  assert.equal(f.calls.count[0].exec, true);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Propagă erorile citirii echipamentelor", async () => {
  const f = fixture(new Error("Eroare citire"));

  await assert.rejects(f.getList({}, 1, 50), /Eroare citire/);
});

test("Propagă erorile numărării echipamentelor", async () => {
  const f = fixture([], new Error("Eroare numărare"));

  await assert.rejects(f.count({}), /Eroare numărare/);
});
