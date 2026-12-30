import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul filtrului pentru modul de alocare.
const { buildEquipmentAssignmentFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentAssignmentFilter.ts",
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(mode) {
  return structuredClone(buildEquipmentAssignmentFilter(mode));
}

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un filtru gol în lipsa modului de alocare", () => {
  assert.deepEqual(buildFilter(), {});
});

// ============================================================
// MODURI DE ALOCARE EXPLICITE
// ============================================================

for (const mode of ["mobile", "fixed"]) {
  test(`Filtrează exact modul de alocare ${mode}`, () => {
    assert.deepEqual(buildFilter(mode), {
      assignmentMode: mode,
    });
  });
}

// ============================================================
// ALOCARE NESPECIFICATĂ
// ============================================================

test("Construiește filtrul complet pentru alocarea nespecificată", () => {
  assert.deepEqual(buildFilter("unspecified"), {
    assignmentMode: null,
    custodianId: {
      $type: "string",
      $nin: ["", "E0000"],
    },
    $and: [
      {
        $or: [
          { stockStatus: "Atribuit" },
          { stockStatus: "Pierdut" },
          { stockStatus: null },
        ],
      },
    ],
  });
});

test("Alocarea nespecificată necesită un responsabil real", () => {
  const filter = buildFilter("unspecified");

  assert.equal(filter.custodianId.$type, "string");
  assert.deepEqual(filter.custodianId.$nin, ["", "E0000"]);
});

test("Alocarea nespecificată este independentă de gestiune", () => {
  const filter = buildFilter("unspecified");

  assert.equal(Object.hasOwn(filter, "stockroomId"), false);
  assert.equal(Object.hasOwn(filter, "$or"), false);
});

test("Alocarea nespecificată necesită absența modului de alocare", () => {
  const filter = buildFilter("unspecified");

  assert.equal(filter.assignmentMode, null);
});

// ============================================================
// STATUSURI COMPATIBILE
// ============================================================

for (const status of ["Atribuit", "Pierdut", null]) {
  test(`Include statusul ${status ?? "istoric"} în alocările nespecificate`, () => {
    const filter = buildFilter("unspecified");

    const statuses = filter.$and[0].$or.map(
      (condition) => condition.stockStatus,
    );

    assert.ok(statuses.includes(status));
  });
}

for (const status of [
  "Disponibil",
  "Defect",
  "În service",
  "De casat",
  "Casat",
]) {
  test(`Exclude statusul ${status} din alocările nespecificate`, () => {
    const filter = buildFilter("unspecified");

    const statuses = filter.$and[0].$or.map(
      (condition) => condition.stockStatus,
    );

    assert.equal(statuses.includes(status), false);
  });
}

// ============================================================
// ECHIPAMENTE FĂRĂ ALOCARE
// ============================================================

test("Echipamentele fără alocare nu au un mod explicit", () => {
  const filter = buildFilter("none");

  assert.equal(filter.assignmentMode, null);
});

test("Filtrul fără alocare exclude echipamentele care necesită alocare", () => {
  const filter = buildFilter("none");

  assert.ok(Array.isArray(filter.$nor));
  assert.equal(filter.$nor.length, 1);
});

test("Filtrele none și unspecified utilizează aceleași reguli de custodie", () => {
  const unspecified = buildFilter("unspecified");
  const none = buildFilter("none");

  // Separăm condiția comună privind absența modului de alocare.
  const { assignmentMode, ...conditions } = unspecified;

  assert.equal(assignmentMode, null);
  assert.deepEqual(none.$nor, [conditions]);
});

// ============================================================
// INTEGRITATEA FILTRELOR
// ============================================================

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildEquipmentAssignmentFilter("unspecified");
  const second = buildEquipmentAssignmentFilter("unspecified");

  // Verificăm independența obiectelor principale.
  assert.notStrictEqual(first, second);

  // Verificăm independența condițiilor pentru responsabil.
  assert.notStrictEqual(first.custodianId, second.custodianId);
  assert.notStrictEqual(first.custodianId.$nin, second.custodianId.$nin);

  // Verificăm independența condițiilor pentru status.
  assert.notStrictEqual(first.$and, second.$and);
  assert.notStrictEqual(first.$and[0].$or, second.$and[0].$or);
});
