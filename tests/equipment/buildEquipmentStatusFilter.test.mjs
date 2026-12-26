import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm constructorul filtrului de status.
const { buildEquipmentStatusFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentStatusFilter.ts",
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(status) {
  return structuredClone(buildEquipmentStatusFilter(status));
}

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un filtru gol în lipsa statusului", () => {
  assert.deepEqual(buildFilter(), {});
});

test("Returnează un filtru gol pentru undefined", () => {
  assert.deepEqual(buildFilter(undefined), {});
});

// ============================================================
// STATUSURI EXPLICITE
// ============================================================

const explicitStatuses = [
  "Disponibil",
  "Defect",
  "În service",
  "De casat",
  "Pierdut",
  "Casat",
];

for (const status of explicitStatuses) {
  test(`Filtrează exact echipamentele cu statusul ${status}`, () => {
    assert.deepEqual(buildFilter(status), {
      stockStatus: status,
    });
  });
}

// ============================================================
// ECHIPAMENTE ATRIBUITE
// ============================================================

test("Include echipamentele atribuite explicit și istoric", () => {
  assert.deepEqual(buildFilter("Atribuit"), {
    $or: [
      {
        stockStatus: "Atribuit",
      },
      {
        stockStatus: null,
        custodianId: {
          $type: "string",
          $nin: ["", "E0000"],
        },
      },
    ],
  });
});

test("Solicită un responsabil de tip string pentru atribuirea istorică", () => {
  const filter = buildFilter("Atribuit");

  assert.equal(filter.$or[1].custodianId.$type, "string");
});

test("Exclude responsabilul fictiv E0000 din atribuirile istorice", () => {
  const filter = buildFilter("Atribuit");

  assert.ok(filter.$or[1].custodianId.$nin.includes("E0000"));
});

test("Exclude responsabilul gol din atribuirile istorice", () => {
  const filter = buildFilter("Atribuit");

  assert.ok(filter.$or[1].custodianId.$nin.includes(""));
});

test("Atribuirea istorică necesită absența statusului explicit", () => {
  const filter = buildFilter("Atribuit");

  assert.equal(filter.$or[1].stockStatus, null);
});

// ============================================================
// ECHIPAMENTE NECLASIFICATE
// ============================================================

test("Construiește filtrul complet pentru echipamentele neclasificate", () => {
  assert.deepEqual(buildFilter("Neclasificat"), {
    stockStatus: null,
    $or: [{ custodianId: null }, { custodianId: "" }, { custodianId: "E0000" }],
  });
});

test("Echipamentele neclasificate nu au status explicit", () => {
  const filter = buildFilter("Neclasificat");

  assert.equal(filter.stockStatus, null);
});

test("Include echipamentele fără responsabil în categoria neclasificate", () => {
  const filter = buildFilter("Neclasificat");

  assert.ok(filter.$or.some((item) => item.custodianId === null));
});

test("Include responsabilul gol în categoria neclasificate", () => {
  const filter = buildFilter("Neclasificat");

  assert.ok(filter.$or.some((item) => item.custodianId === ""));
});

test("Include responsabilul fictiv E0000 în categoria neclasificate", () => {
  const filter = buildFilter("Neclasificat");

  assert.ok(filter.$or.some((item) => item.custodianId === "E0000"));
});

// ============================================================
// INTEGRITATEA FILTRELOR
// ============================================================

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildEquipmentStatusFilter("Atribuit");
  const second = buildEquipmentStatusFilter("Atribuit");

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.$or, second.$or);
});
