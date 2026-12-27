import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm configurațiile reale.
const queryConstants = loadModule(
  "src/features/equipment/constants/equipmentQuery.constants.ts",
);

const sortConstants = loadModule(
  "src/features/equipment/constants/equipmentSort.constants.ts",
);

const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const projectionModule = loadModule(
  "src/features/equipment/server/projections/equipmentListProjection.ts",
);

const { EquipmentQueryError } = errorModule;
const { equipmentListProjection } = projectionModule;
const { EQUIPMENT_PAGINATION_CONFIG } = queryConstants;

// Simulăm expresia pentru a verifica transmiterea
// câmpului corect către constructor.
const expressionModule = {
  buildEquipmentComputedSortExpression(field) {
    return { calculatedField: field };
  },
};

// Încărcăm constructorul pipeline-ului.
const { buildEquipmentComputedSortPipeline } = loadModule(
  "src/features/equipment/server/pipelines/buildEquipmentComputedSortPipeline.ts",
  {
    "@/features/equipment/constants/equipmentQuery.constants": queryConstants,

    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,

    "@/features/equipment/server/projections/equipmentListProjection":
      projectionModule,

    "@/features/equipment/server/expressions/buildEquipmentComputedSortExpression":
      expressionModule,
  },
);

// Normalizăm obiectele provenite din contextul izolat.
function buildPipeline(
  field = "stockStatus",
  direction,
  filter = {},
  skip = 0,
  pageSize = 25,
) {
  return structuredClone(
    buildEquipmentComputedSortPipeline(
      filter,
      skip,
      pageSize,
      field,
      direction,
    ),
  );
}

// Verificăm erorile de validare.
function expectSortError(field, direction, expectedField) {
  assert.throws(
    () => buildPipeline(field, direction),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.field, expectedField);

      return true;
    },
  );
}

// ============================================================
// STRUCTURA PIPELINE-ULUI
// ============================================================

test("Construiește exact șase etape", () => {
  const pipeline = buildPipeline();

  assert.equal(pipeline.length, 6);
});

test("Respectă ordinea operațiilor MongoDB", () => {
  const pipeline = buildPipeline();

  assert.deepEqual(
    pipeline.map((stage) => Object.keys(stage)[0]),
    ["$match", "$set", "$sort", "$skip", "$limit", "$project"],
  );
});

// ============================================================
// FILTRARE ȘI PERMISIUNI
// ============================================================

test("Acceptă un filtru gol", () => {
  const pipeline = buildPipeline();

  assert.deepEqual(pipeline[0], { $match: {} });
});

test("Păstrează integral filtrele de acces și căutare", () => {
  const filter = {
    $and: [
      {
        ownerDepartmentId: "D001",
      },
      {
        category: { $in: ["CategoryA", "CategoryB"] },
      },
      {
        stockStatus: "Disponibil",
      },
    ],
  };

  const pipeline = buildPipeline("stockStatus", "asc", filter);

  assert.deepEqual(pipeline[0].$match, filter);
});

test("Nu modifică filtrul primit", () => {
  const filter = Object.freeze({
    stockroomId: "G001",
    ownerDepartmentId: "D001",
  });

  const original = structuredClone(filter);

  buildPipeline("stockStatus", "asc", filter);

  assert.deepEqual(filter, original);
});

// ============================================================
// SORTAREA CALCULATĂ
// ============================================================

for (const field of ["stockStatus", "assignmentMode"]) {
  test(`Utilizează expresia corespunzătoare pentru ${field}`, () => {
    const pipeline = buildPipeline(field);

    assert.deepEqual(pipeline[1], {
      $set: {
        __sortPriority: {
          calculatedField: field,
        },
      },
    });
  });

  test(`Sortează crescător după ${field}`, () => {
    const pipeline = buildPipeline(field, "asc");

    assert.deepEqual(pipeline[2].$sort, {
      __sortPriority: 1,
      _id: 1,
    });
  });

  test(`Sortează descrescător după ${field}`, () => {
    const pipeline = buildPipeline(field, "desc");

    assert.deepEqual(pipeline[2].$sort, {
      __sortPriority: -1,
      _id: -1,
    });
  });
}

test("Utilizează direcția implicită din configurație", () => {
  const pipeline = buildPipeline();

  const direction =
    EQUIPMENT_PAGINATION_CONFIG.defaultSortDirection === "asc" ? 1 : -1;

  assert.deepEqual(pipeline[2].$sort, {
    __sortPriority: direction,
    _id: direction,
  });
});

// ============================================================
// PAGINARE
// ============================================================

test("Permite prima pagină fără omiterea documentelor", () => {
  const pipeline = buildPipeline();

  assert.deepEqual(pipeline[3], { $skip: 0 });
});

test("Aplică numărul corect de documente omise", () => {
  const pipeline = buildPipeline("stockStatus", "asc", {}, 100, 50);

  assert.deepEqual(pipeline[3], { $skip: 100 });
});

test("Aplică dimensiunea paginii solicitate", () => {
  const pipeline = buildPipeline("stockStatus", "asc", {}, 100, 50);

  assert.deepEqual(pipeline[4], { $limit: 50 });
});

// ============================================================
// PROIECȚIA REZULTATELOR
// ============================================================

test("Utilizează proiecția minimală existentă", () => {
  const pipeline = buildPipeline();

  assert.deepEqual(
    pipeline[5].$project,
    structuredClone(equipmentListProjection),
  );
});

test("Exclude prioritatea temporară din proiecția de includere", () => {
  const projection = buildPipeline()[5].$project;

  assert.equal(projection.id, 1);
  assert.equal(Object.hasOwn(projection, "__sortPriority"), false);
});

test("Exclude identificatorul intern MongoDB", () => {
  const projection = buildPipeline()[5].$project;

  assert.equal(projection._id, 0);
});

test("Exclude proprietățile voluminoase din proiecție", () => {
  const projection = buildPipeline()[5].$project;

  for (const field of ["notes", "logs", "stockHistory", "pvRef"]) {
    assert.equal(Object.hasOwn(projection, field), false);
  }
});

// ============================================================
// VALIDAREA CÂMPURILOR
// ============================================================

for (const field of [
  "id",
  "model",
  "series",
  "projectName",
  "custodianName",
  "unknown",
  "__proto__",
  "constructor",
  "",
]) {
  test(`Respinge câmpul de sortare "${field}"`, () => {
    expectSortError(field, "asc", "sortBy");
  });
}

// ============================================================
// VALIDAREA DIRECȚIEI
// ============================================================

for (const direction of ["ASC", "DESC", "invalid", "", 0, 1, -1, null]) {
  test(`Respinge direcția invalidă "${direction}"`, () => {
    expectSortError("stockStatus", direction, "sortDirection");
  });
}
