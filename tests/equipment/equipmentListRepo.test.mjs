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

// Încărcăm constructorul real pentru sortarea calculată.
// Simulăm exclusiv expresia de calcul a priorității,
// deoarece aceasta are teste dedicate.
const computedSortPipelineModule = loadModule(
  "src/features/equipment/server/pipelines/buildEquipmentComputedSortPipeline.ts",
  {
    "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

    "@/features/equipment/server/projections/equipmentListProjection":
      projectionModule,

    "@/features/equipment/server/expressions/buildEquipmentComputedSortExpression":
      {
        buildEquipmentComputedSortExpression(field) {
          return { calculatedField: field };
        },
      },
  },
);
// ============================================================
// DEPENDENȚELE SORTĂRII RELAȚIONALE
// ============================================================

// Simulăm exclusiv numele colecțiilor Mongoose.
// Nu inițializăm modele și nu accesăm baza de date.
function createCollectionModel(name) {
  return {
    __esModule: true,
    default: {
      collection: { name },
    },
  };
}

// Încărcăm constructorul real pentru relațiile MongoDB.
const relationLookupModule = loadModule(
  "src/features/equipment/server/pipelines/buildEquipmentRelationLookup.ts",
  {
    "@/features/employees/server/models/employee.model":
      createCollectionModel("employees"),

    "@/features/projects/server/models/project.model":
      createCollectionModel("projects"),

    "@/features/stockrooms/server/models/stockroom.model":
      createCollectionModel("stockrooms"),

    "@/features/departments/server/models/department.model":
      createCollectionModel("departments"),

    "@/features/locations/server/models/location.model":
      createCollectionModel("locations"),

    "@/infrastructure/database/legacyUnit.model":
      createCollectionModel("organizationunits"),
  },
);

// Încărcăm pipeline-ul relațional cu dependențele reale.
const relationalSortPipelineModule = loadModule(
  "src/features/equipment/server/pipelines/buildEquipmentRelationalSortPipeline.ts",
  {
    "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

    "@/features/equipment/server/projections/equipmentListProjection":
      projectionModule,

    "@/features/equipment/server/pipelines/buildEquipmentRelationLookup":
      relationLookupModule,
  },
);

// ============================================================
// DEPENDENȚELE STATISTICILOR INVENTARULUI
// ============================================================

// Încărcăm categoriile reale ale echipamentelor.
const equipmentCategoriesModule = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

// Încărcăm configurația reală a grupurilor.
const equipmentFiltersModule = loadModule(
  "src/features/equipment/constants/equipmentFilters.ts",
  {
    "./equipmentCategorys": equipmentCategoriesModule,

    "@/features/permissions/policy": {
      can() {
        throw new Error("Verificare neașteptată a permisiunilor.");
      },

      device() {
        throw new Error("Clasificare neașteptată a dispozitivului.");
      },
    },
  },
);

// Încărcăm expresia pentru clasificarea echipamentelor.
const statisticsGroupModule = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentGroupExpression.ts",
  {
    "@/features/equipment/constants/equipmentFilters": equipmentFiltersModule,
  },
);

// Încărcăm expresia pentru statusul operațional.
const statisticsStatusModule = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentStatusExpression.ts",
);

// Încărcăm pipeline-ul real al statisticilor.
const statisticsPipelineModule = loadModule(
  "src/features/equipment/server/pipelines/buildEquipmentStatisticsPipeline.ts",
  {
    "@/features/equipment/server/expressions/buildEquipmentGroupExpression":
      statisticsGroupModule,

    "@/features/equipment/server/expressions/buildEquipmentStatusExpression":
      statisticsStatusModule,
  },
);

// Simulăm modelul Mongoose și memorăm operațiile executate.
function fixture(records = [], total = 0) {
  const calls = {
    find: [],
    aggregate: [],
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

    // Simulăm executarea unui pipeline MongoDB.
    aggregate(pipeline) {
      const call = {
        pipeline: structuredClone(pipeline),
        operations: [],
      };

      calls.aggregate.push(call);

      return {
        // Memorăm regulile de comparare utilizate.
        collation(value) {
          call.collation = structuredClone(value);
          call.operations.push("collation");

          return this;
        },

        // Simulăm executarea interogării și eventualele erori.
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

      "@/features/equipment/server/pipelines/buildEquipmentComputedSortPipeline":
        computedSortPipelineModule,

      "@/features/equipment/constants/equipmentSort.constants": sortConstants,

      "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

      "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

      "@/features/equipment/server/pipelines/buildEquipmentRelationalSortPipeline":
        relationalSortPipelineModule,

      "@/features/equipment/server/pipelines/buildEquipmentStatisticsPipeline":
        statisticsPipelineModule,
    },
  );

  return {
    calls,
    getList: repository.getEquipmentList,
    count: repository.countEquipment,
    getLossHistory: repository.getEquipmentLossHistory,
    getStatistics: repository.getEquipmentStatistics,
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

for (const field of ["unknown", "__proto__", "constructor", "toString", ""]) {
  test(`Respinge sortarea nesuportată după ${field}`, async () => {
    const f = fixture();

    await assert.rejects(
      f.getList({}, 1, 50, {
        sortBy: field,
        sortDirection: "asc",
      }),
      errorModule.EquipmentQueryError,
    );

    assert.equal(f.calls.find.length, 0);
    assert.equal(f.calls.aggregate.length, 0);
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

// ============================================================
// SORTAREA CALCULATĂ
// ============================================================

for (const field of ["stockStatus", "assignmentMode"]) {
  test(`Utilizează aggregate pentru ${field}`, async () => {
    const f = fixture();

    await f.getList({}, 1, 25, {
      sortBy: field,
      sortDirection: "asc",
    });

    assert.equal(f.calls.aggregate.length, 1);
    assert.equal(f.calls.find.length, 0);
    assert.equal(f.calls.count.length, 0);
  });

  test(`Transmite expresia corectă pentru ${field}`, async () => {
    const f = fixture();

    await f.getList({}, 1, 25, {
      sortBy: field,
      sortDirection: "asc",
    });

    const pipeline = f.calls.aggregate[0].pipeline;

    assert.deepEqual(pipeline[1].$set, {
      __sortPriority: {
        calculatedField: field,
      },
    });
  });

  for (const [direction, expected] of [
    ["asc", 1],
    ["desc", -1],
  ]) {
    test(`Aplică sortarea ${direction} pentru ${field}`, async () => {
      const f = fixture();

      await f.getList({}, 1, 25, {
        sortBy: field,
        sortDirection: direction,
      });

      const pipeline = f.calls.aggregate[0].pipeline;

      assert.deepEqual(pipeline[2].$sort, {
        __sortPriority: expected,
        _id: expected,
      });
    });
  }
}

// ============================================================
// PAGINAREA REZULTATELOR CALCULATE
// ============================================================

for (const [page, pageSize, expectedSkip] of [
  [1, 25, 0],
  [2, 25, 25],
  [3, 50, 100],
  [10, 25, 225],
]) {
  test(`Aplică paginarea calculată pentru pagina ${page}`, async () => {
    const f = fixture();

    await f.getList({}, page, pageSize, {
      sortBy: "stockStatus",
      sortDirection: "asc",
    });

    const pipeline = f.calls.aggregate[0].pipeline;

    assert.equal(pipeline[3].$skip, expectedSkip);
    assert.equal(pipeline[4].$limit, pageSize);
  });
}

// ============================================================
// FILTRE ȘI PERMISIUNI
// ============================================================

test("Păstrează filtrele de acces în pipeline", async () => {
  const f = fixture();

  const filter = {
    $and: [
      {
        ownerDepartmentId: "D001",
      },
      {
        category: {
          $in: ["CategoryA", "CategoryB"],
        },
      },
    ],
  };

  await f.getList(filter, 1, 25, {
    sortBy: "stockStatus",
    sortDirection: "asc",
  });

  const pipeline = f.calls.aggregate[0].pipeline;

  assert.deepEqual(pipeline[0].$match, filter);
});

test("Utilizează aceeași proiecție minimală pentru aggregate", async () => {
  const f = fixture();

  await f.getList({}, 1, 25, {
    sortBy: "assignmentMode",
  });

  const pipeline = f.calls.aggregate[0].pipeline;

  assert.deepEqual(
    pipeline[5].$project,
    structuredClone(projectionModule.equipmentListProjection),
  );
});

// ============================================================
// EXECUTAREA INTEROGĂRII
// ============================================================

test("Aplică regulile de comparare pentru aggregate", async () => {
  const f = fixture();

  await f.getList({}, 1, 25, {
    sortBy: "stockStatus",
  });

  assert.deepEqual(f.calls.aggregate[0].collation, {
    locale: "en",
    numericOrdering: true,
  });
});

test("Execută aggregate în ordinea corectă", async () => {
  const f = fixture();

  await f.getList({}, 1, 25, {
    sortBy: "stockStatus",
  });

  assert.deepEqual(f.calls.aggregate[0].operations, ["collation", "exec"]);
});

test("Returnează rezultatele primite de la aggregate", async () => {
  const records = [
    { id: "TEST001", stockStatus: "Disponibil" },
    { id: "TEST002", stockStatus: "Defect" },
  ];

  const f = fixture(records);

  const result = await f.getList({}, 1, 25, {
    sortBy: "stockStatus",
  });

  assert.deepEqual(result, records);
});

test("Returnează o listă goală când aggregate nu găsește rezultate", async () => {
  const f = fixture();

  const result = await f.getList({}, 1, 25, {
    sortBy: "assignmentMode",
  });

  assert.deepEqual(result, []);
});

test("Propagă erorile provenite din aggregate", async () => {
  const error = new Error("Eroare simulată aggregate");

  const f = fixture(error);

  await assert.rejects(
    f.getList({}, 1, 25, {
      sortBy: "stockStatus",
    }),
    (receivedError) => receivedError === error,
  );
});

// ============================================================
// PROTECȚIE ÎMPOTRIVA INTEROGĂRILOR INUTILE
// ============================================================

test("Sortarea directă nu execută aggregate", async () => {
  const f = fixture();

  await f.getList({}, 1, 25, {
    sortBy: "model",
    sortDirection: "asc",
  });

  assert.equal(f.calls.find.length, 1);
  assert.equal(f.calls.aggregate.length, 0);
});

test("Sortarea implicită nu execută aggregate", async () => {
  const f = fixture();

  await f.getList({}, 1, 25);

  assert.equal(f.calls.find.length, 1);
  assert.equal(f.calls.aggregate.length, 0);
});

test("Paginarea invalidă împiedică executarea aggregate", async () => {
  const f = fixture();

  await assert.rejects(
    f.getList({}, 0, 25, {
      sortBy: "stockStatus",
    }),
    /Numărul paginii este invalid/,
  );

  assert.equal(f.calls.aggregate.length, 0);
  assert.equal(f.calls.find.length, 0);
});

test("Direcția invalidă împiedică executarea aggregate", async () => {
  const f = fixture();

  await assert.rejects(
    f.getList({}, 1, 25, {
      sortBy: "stockStatus",
      sortDirection: "invalid",
    }),
    errorModule.EquipmentQueryError,
  );

  assert.equal(f.calls.aggregate.length, 0);
  assert.equal(f.calls.find.length, 0);
});

// ============================================================
// SORTAREA RELAȚIONALĂ
// ============================================================

// Definim colecțiile necesare fiecărei coloane.
const relationalCases = [
  ["custodianName", ["employees"]],

  ["projectName", ["projects"]],

  ["stockroomName", ["stockrooms", "organizationunits"]],

  ["ownerDepartmentName", ["departments", "organizationunits"]],

  [
    "departmentName",
    ["stockrooms", "organizationunits", "departments", "organizationunits"],
  ],

  [
    "locationName",
    ["stockrooms", "organizationunits", "locations", "organizationunits"],
  ],
];

// Obținem pipeline-ul generat de repository.
async function getRelationalPipeline(field, direction = "asc", filter = {}) {
  const f = fixture();

  await f.getList(filter, 3, 25, {
    sortBy: field,
    sortDirection: direction,
  });

  assert.equal(f.calls.aggregate.length, 1);
  assert.equal(f.calls.find.length, 0);
  assert.equal(f.calls.count.length, 0);

  return f.calls.aggregate[0].pipeline;
}

for (const [field, collections] of relationalCases) {
  test(`Utilizează exclusiv colecțiile necesare pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    const lookups = pipeline
      .filter((stage) => stage.$lookup)
      .map((stage) => stage.$lookup.from);

    assert.deepEqual(lookups, collections);
  });

  test(`Utilizează identificatorul de domeniu pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    const lookups = pipeline.filter((stage) => stage.$lookup);

    for (const stage of lookups) {
      assert.equal(stage.$lookup.foreignField, "id");
    }
  });

  test(`Limitează fiecare relație la un document pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    const lookups = pipeline.filter((stage) => stage.$lookup);

    for (const stage of lookups) {
      assert.ok(
        stage.$lookup.pipeline.some((operation) => operation.$limit === 1),
      );
    }
  });

  test(`Păstrează filtrele de acces pentru ${field}`, async () => {
    const filter = {
      ownerDepartmentId: "D001",
      category: { $in: ["CategoryA"] },
    };

    const pipeline = await getRelationalPipeline(field, "asc", filter);

    assert.deepEqual(pipeline[0], {
      $match: filter,
    });
  });

  for (const [direction, expected] of [
    ["asc", 1],
    ["desc", -1],
  ]) {
    test(`Aplică sortarea relațională ${direction} pentru ${field}`, async () => {
      const pipeline = await getRelationalPipeline(field, direction);

      const sortStage = pipeline.find((stage) => stage.$sort);

      assert.deepEqual(sortStage.$sort, {
        __sortName: expected,
        _id: expected,
      });
    });
  }

  test(`Aplică paginarea după sortare pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    assert.ok(pipeline.at(-4).$sort);
    assert.deepEqual(pipeline.at(-3), { $skip: 50 });
    assert.deepEqual(pipeline.at(-2), { $limit: 25 });
  });

  test(`Păstrează proiecția minimală pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    assert.deepEqual(
      pipeline.at(-1).$project,
      structuredClone(projectionModule.equipmentListProjection),
    );
  });

  test(`Nu multiplică documentele prin unwind pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    assert.equal(
      pipeline.some((stage) => Object.hasOwn(stage, "$unwind")),
      false,
    );
  });
}

// ============================================================
// COMPATIBILITATE CU ECHIPAMENTELE ISTORICE
// ============================================================

for (const [field, localField] of [
  ["custodianName", "custodianId"],
  ["projectName", "projectId"],
]) {
  test(`Ignoră responsabilul fictiv pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    const stage = pipeline.find(
      (operation) => operation.$set?.__sortRelationId,
    );

    assert.deepEqual(stage.$set.__sortRelationId, {
      $cond: [{ $eq: ["$custodianId", "E0000"] }, null, `$${localField}`],
    });
  });
}

// ============================================================
// AMPLASAREA ECHIPAMENTELOR
// ============================================================

for (const [field, placement] of [
  ["departmentName", "departmentId"],
  ["locationName", "locationId"],
]) {
  test(`Prioritizează amplasarea din gestiune pentru ${field}`, async () => {
    const pipeline = await getRelationalPipeline(field);

    const stage = pipeline.find(
      (operation) => operation.$set?.__sortRelationId,
    );

    assert.deepEqual(stage.$set.__sortRelationId, {
      $ifNull: [`$__sortStockroom.${placement}`, `$${placement}`],
    });
  });
}

test("Departamentul proprietar este independent de gestiune", async () => {
  const pipeline = await getRelationalPipeline("ownerDepartmentName");

  const lookup = pipeline.find((stage) => stage.$lookup);

  assert.equal(lookup.$lookup.localField, "ownerDepartmentId");
  assert.equal(lookup.$lookup.from, "departments");
});

// ============================================================
// VALIDAREA SORTĂRII RELAȚIONALE
// ============================================================

test("Respinge direcția relațională invalidă înainte de interogare", async () => {
  const f = fixture();

  await assert.rejects(
    f.getList({}, 1, 25, {
      sortBy: "custodianName",
      sortDirection: "invalid",
    }),
    errorModule.EquipmentQueryError,
  );

  assert.equal(f.calls.aggregate.length, 0);
  assert.equal(f.calls.find.length, 0);
});

// ============================================================
// ISTORICUL MINIMAL AL ECHIPAMENTELOR PIERDUTE
// ============================================================

test("Nu solicită istoricul pentru identificatori inexistenți", async () => {
  const f = fixture();

  const result = await f.getLossHistory([]);

  assert.equal(result.length, 0);
  assert.equal(f.calls.find.length, 0);
});

test("Solicită exclusiv echipamentele pierdute", async () => {
  const f = fixture();

  await f.getLossHistory(["TEST001", "TEST002"]);

  assert.deepEqual(f.calls.find[0].filter, {
    id: {
      $in: ["TEST001", "TEST002"],
    },
    stockStatus: "Pierdut",
  });
});

test("Utilizează proiecția minimală pentru istoricul pierderilor", async () => {
  const f = fixture();

  await f.getLossHistory(["TEST001"]);

  assert.deepEqual(f.calls.find[0].projection, {
    _id: 0,
    id: 1,
    stockStatus: 1,
    "stockHistory.action": 1,
    "stockHistory.from": 1,
    "stockHistory.to": 1,
  });
});

test("Utilizează lean și exec pentru istoricul pierderilor", async () => {
  const f = fixture();

  await f.getLossHistory(["TEST001"]);

  assert.deepEqual(f.calls.find[0].operations, ["lean", "exec"]);
});

test("Încarcă 100 de istorice printr-o singură interogare", async () => {
  const f = fixture();

  const ids = Array.from({ length: 100 }, (_, index) => `TEST${index}`);

  await f.getLossHistory(ids);

  assert.equal(f.calls.find.length, 1);
  assert.equal(f.calls.find[0].filter.id.$in.length, 100);
  assert.equal(f.calls.aggregate.length, 0);
});

test("Propagă erorile încărcării istoricului", async () => {
  const error = new Error("Eroare simulată");

  const f = fixture(error);

  await assert.rejects(
    f.getLossHistory(["TEST001"]),
    (receivedError) => receivedError === error,
  );
});

// ============================================================
// STATISTICILE INVENTARULUI
// ============================================================

test("Statisticile utilizează o singură agregare", async () => {
  const f = fixture();

  await f.getStatistics({});

  assert.equal(f.calls.aggregate.length, 1);
  assert.equal(f.calls.find.length, 0);
  assert.equal(f.calls.count.length, 0);
});

test("Pipeline-ul statisticilor conține exact trei etape", async () => {
  const f = fixture();

  await f.getStatistics({});

  const pipeline = f.calls.aggregate[0].pipeline;

  assert.deepEqual(
    pipeline.map((stage) => Object.keys(stage)[0]),
    ["$match", "$group", "$project"],
  );
});

test("Statisticile păstrează integral filtrele de acces", async () => {
  const f = fixture();

  const filter = {
    $and: [
      { ownerDepartmentId: "D001" },
      { category: { $in: ["CategoryA", "CategoryB"] } },
    ],
  };

  await f.getStatistics(filter);

  const pipeline = f.calls.aggregate[0].pipeline;

  assert.deepEqual(pipeline[0].$match, filter);
});

test("Statisticile acceptă un filtru gol", async () => {
  const f = fixture();

  await f.getStatistics({});

  assert.deepEqual(f.calls.aggregate[0].pipeline[0], {
    $match: {},
  });
});

test("Grupează simultan după categorie și status", async () => {
  const f = fixture();

  await f.getStatistics({});

  const group = f.calls.aggregate[0].pipeline[1].$group;

  assert.deepEqual(Object.keys(group._id).sort(), ["group", "status"]);

  assert.ok(group._id.group.$switch);
  assert.ok(group._id.status.$ifNull);
});

test("Utilizează expresia reală pentru clasificarea echipamentelor", async () => {
  const f = fixture();

  await f.getStatistics({});

  const group = f.calls.aggregate[0].pipeline[1].$group;

  assert.deepEqual(
    group._id.group,
    structuredClone(statisticsGroupModule.buildEquipmentGroupExpression()),
  );
});

test("Utilizează expresia reală pentru statusurile istorice", async () => {
  const f = fixture();

  await f.getStatistics({});

  const group = f.calls.aggregate[0].pipeline[1].$group;

  assert.deepEqual(
    group._id.status,
    structuredClone(statisticsStatusModule.buildEquipmentStatusExpression()),
  );
});

test("Numără fiecare echipament o singură dată în grup", async () => {
  const f = fixture();

  await f.getStatistics({});

  const group = f.calls.aggregate[0].pipeline[1].$group;

  assert.deepEqual(group.count, {
    $sum: 1,
  });
});

test("Proiecția statisticilor conține exclusiv datele necesare", async () => {
  const f = fixture();

  await f.getStatistics({});

  const projection = f.calls.aggregate[0].pipeline[2].$project;

  assert.deepEqual(projection, {
    _id: 0,
    group: "$_id.group",
    status: "$_id.status",
    count: 1,
  });
});

test("Statisticile sunt independente de paginare și sortare", async () => {
  const f = fixture();

  await f.getStatistics({});

  const pipeline = f.calls.aggregate[0].pipeline;

  for (const operator of ["$skip", "$limit", "$sort", "$lookup"]) {
    assert.equal(
      pipeline.some((stage) => Object.hasOwn(stage, operator)),
      false,
    );
  }
});

test("Returnează rezultatele agregării statisticilor", async () => {
  const records = [
    {
      group: "sisteme",
      status: "Disponibil",
      count: 100,
    },
    {
      group: "tablete",
      status: "Atribuit",
      count: 50,
    },
  ];

  const f = fixture(records);

  const result = await f.getStatistics({});

  assert.deepEqual(result, records);
});

test("Returnează o listă goală pentru inventarul gol", async () => {
  const f = fixture([]);

  const result = await f.getStatistics({});

  assert.deepEqual(result, []);
});

test("Propagă erorile agregării statisticilor", async () => {
  const error = new Error("Eroare simulată statistici");

  const f = fixture(error);

  await assert.rejects(
    f.getStatistics({}),
    (receivedError) => receivedError === error,
  );
});
