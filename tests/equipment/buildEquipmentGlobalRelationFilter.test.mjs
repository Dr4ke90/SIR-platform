import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul real al filtrului de amplasare.
const placementFilterModule = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPlacementFilter.ts",
);

// Pregătim repository-ul simulat pentru gestiuni.
function fixture(placements = []) {
  let placementCalls = 0;

  const { buildEquipmentGlobalRelationFilter } = loadModule(
    "src/features/equipment/server/services/buildEquipmentGlobalRelationFilter.ts",
    {
      "@/features/equipment/server/filters/buildEquipmentPlacementFilter":
        placementFilterModule,

      "@/features/stockrooms/server/repositories/stockroomRepo": {
        async getStockroomPlacements() {
          placementCalls++;

          if (placements instanceof Error) {
            throw placements;
          }

          return placements;
        },
      },
    },
  );

  return {
    async build(filters) {
      return structuredClone(await buildEquipmentGlobalRelationFilter(filters));
    },

    getPlacementCalls() {
      return placementCalls;
    },
  };
}

// Gestiuni sintetice pentru verificarea amplasării.
const placements = [
  {
    id: "G001",
    name: "Gestiune IT",
    departmentId: "D001",
    locationId: "L001",
  },
  {
    id: "G002",
    name: "Gestiune HVAC",
    departmentId: "D002",
    locationId: "L002",
  },
];

// ============================================================
// FILTRE INACTIVE
// ============================================================

test("Returnează o listă goală în lipsa filtrelor", async () => {
  const f = fixture();

  assert.deepEqual(await f.build(), []);
  assert.equal(f.getPlacementCalls(), 0);
});

test("Ignoră listele goale de identificatori", async () => {
  const f = fixture();

  const result = await f.build({
    custodianIds: [],
    projectIds: [],
    stockroomIds: [],
    ownerDepartmentIds: [],
    departmentIds: [],
    locationIds: [],
  });

  assert.deepEqual(result, []);
  assert.equal(f.getPlacementCalls(), 0);
});

// ============================================================
// RELAȚII DIRECTE
// ============================================================

const relations = [
  {
    source: "custodianIds",
    target: "custodianId",
    ids: ["E001", "E002"],
  },
  {
    source: "projectIds",
    target: "projectId",
    ids: ["P001", "P002"],
  },
  {
    source: "stockroomIds",
    target: "stockroomId",
    ids: ["G001", "G002"],
  },
  {
    source: "ownerDepartmentIds",
    target: "ownerDepartmentId",
    ids: ["D001", "D002"],
  },
];

for (const { source, target, ids } of relations) {
  test(`Construiește condiția globală pentru ${source}`, async () => {
    const f = fixture();

    const result = await f.build({
      [source]: ids,
    });

    assert.deepEqual(result, [
      {
        [target]: {
          $in: ids,
        },
      },
    ]);
  });

  test(`Nu încarcă amplasările pentru ${source}`, async () => {
    const f = fixture();

    await f.build({
      [source]: ids,
    });

    assert.equal(f.getPlacementCalls(), 0);
  });
}

// ============================================================
// COMBINAREA RELAȚIILOR DIRECTE
// ============================================================

test("Păstrează independente toate condițiile directe", async () => {
  const f = fixture();

  const result = await f.build({
    custodianIds: ["E001"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
    ownerDepartmentIds: ["D001"],
  });

  assert.deepEqual(result, [
    { custodianId: { $in: ["E001"] } },
    { projectId: { $in: ["P001"] } },
    { stockroomId: { $in: ["G001"] } },
    { ownerDepartmentId: { $in: ["D001"] } },
  ]);

  assert.equal(f.getPlacementCalls(), 0);
});

// ============================================================
// DEPARTAMENTUL OPERAȚIONAL
// ============================================================

test("Include gestiunile departamentului identificat", async () => {
  const f = fixture(placements);

  const result = await f.build({
    departmentIds: ["D001"],
  });

  assert.deepEqual(result, [
    {
      $or: [
        {
          stockroomId: { $in: ["G001"] },
        },
        {
          departmentId: { $in: ["D001"] },
          stockroomId: { $nin: ["G001", "G002"] },
        },
      ],
    },
  ]);

  assert.equal(f.getPlacementCalls(), 1);
});

test("Filtrează direct departamentul în lipsa gestiunilor", async () => {
  const f = fixture();

  const result = await f.build({
    departmentIds: ["D001"],
  });

  assert.deepEqual(result, [
    {
      departmentId: { $in: ["D001"] },
    },
  ]);
});

// ============================================================
// LOCAȚIA ECHIPAMENTULUI
// ============================================================

test("Include gestiunile locației identificate", async () => {
  const f = fixture(placements);

  const result = await f.build({
    locationIds: ["L002"],
  });

  assert.deepEqual(result, [
    {
      $or: [
        {
          stockroomId: { $in: ["G002"] },
        },
        {
          locationId: { $in: ["L002"] },
          stockroomId: { $nin: ["G001", "G002"] },
        },
      ],
    },
  ]);

  assert.equal(f.getPlacementCalls(), 1);
});

test("Filtrează direct locația în lipsa gestiunilor", async () => {
  const f = fixture();

  const result = await f.build({
    locationIds: ["L001"],
  });

  assert.deepEqual(result, [
    {
      locationId: { $in: ["L001"] },
    },
  ]);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Încarcă amplasările o singură dată pentru ambele criterii", async () => {
  const f = fixture(placements);

  await f.build({
    departmentIds: ["D001"],
    locationIds: ["L002"],
  });

  assert.equal(f.getPlacementCalls(), 1);
});

test("Păstrează separat departamentul și locația pentru căutarea globală", async () => {
  const f = fixture(placements);

  const result = await f.build({
    departmentIds: ["D001"],
    locationIds: ["L002"],
  });

  assert.equal(result.length, 2);

  assert.deepEqual(result[0].$or[0].stockroomId.$in, ["G001"]);

  assert.deepEqual(result[1].$or[0].stockroomId.$in, ["G002"]);
});

test("Nu combină departamentul și locația prin AND", async () => {
  const f = fixture(placements);

  const result = await f.build({
    departmentIds: ["D001"],
    locationIds: ["L001"],
  });

  assert.equal(
    result.some((condition) => Object.hasOwn(condition, "$and")),
    false,
  );
});

// ============================================================
// INTEGRAREA TUTUROR RELAȚIILOR
// ============================================================

test("Construiește toate cele șase condiții relaționale", async () => {
  const f = fixture(placements);

  const result = await f.build({
    custodianIds: ["E001"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
    ownerDepartmentIds: ["D001"],
    departmentIds: ["D001"],
    locationIds: ["L001"],
  });

  assert.equal(result.length, 6);
  assert.equal(f.getPlacementCalls(), 1);
});

test("Ignoră relațiile fără rezultate și păstrează restul condițiilor", async () => {
  const f = fixture();

  const result = await f.build({
    custodianIds: [],
    projectIds: ["P001"],
    stockroomIds: [],
    departmentIds: [],
    locationIds: [],
  });

  assert.deepEqual(result, [
    {
      projectId: { $in: ["P001"] },
    },
  ]);

  assert.equal(f.getPlacementCalls(), 0);
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică filtrele originale", async () => {
  const f = fixture(placements);

  const filters = Object.freeze({
    departmentIds: Object.freeze(["D001"]),
    locationIds: Object.freeze(["L001"]),
  });

  const original = structuredClone(filters);

  await f.build(filters);

  assert.deepEqual(filters, original);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Propagă erorile de încărcare a gestiunilor", async () => {
  const f = fixture(new Error("Eroare gestiuni"));

  await assert.rejects(
    f.build({
      departmentIds: ["D001"],
    }),
    /Eroare gestiuni/,
  );
});
