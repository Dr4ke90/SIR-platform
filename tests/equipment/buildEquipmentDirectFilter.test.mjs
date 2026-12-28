import test from "node:test";
import assert from "node:assert/strict";
import { loadEquipmentGroups } from "../helpers/loadEquipmentGroups.mjs";
import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția reutilizabilă pentru expresii regulate.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");
const { groupExpression } = loadEquipmentGroups();

// Încărcăm constructorul de filtre cu dependențele reale.
const { buildEquipmentDirectFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentDirectFilter.ts",
  {
    "@/shared/utils/escapeRegex": escapeRegexModule,

    "@/features/equipment/server/expressions/buildEquipmentGroupExpression":
      groupExpression,
  },
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(filters) {
  return structuredClone(buildEquipmentDirectFilter(filters));
}

// ============================================================
// FILTRE GOALE
// ============================================================

test("Returnează un filtru gol în lipsa parametrilor", () => {
  assert.deepEqual(buildFilter(), {});
});

test("Returnează un filtru gol pentru un obiect gol", () => {
  assert.deepEqual(buildFilter({}), {});
});

// ============================================================
// FILTRE CU POTRIVIRE EXACTĂ
// ============================================================

test("Filtrează exact după tipul echipamentului", () => {
  assert.deepEqual(buildFilter({ type: "Laptop" }), {
    type: "Laptop",
  });
});

test("Filtrează exact după categoria echipamentului", () => {
  assert.deepEqual(buildFilter({ category: "Sisteme-it" }), {
    category: "Sisteme-it",
  });
});

// ============================================================
// FILTRE CU POTRIVIRE PARȚIALĂ
// ============================================================

const partialFields = ["id", "model", "series"];

for (const field of partialFields) {
  test(`Permite căutarea parțială după ${field}`, () => {
    const result = buildFilter({
      [field]: "Test123",
    });

    assert.deepEqual(result, {
      [field]: {
        $regex: "Test123",
        $options: "i",
      },
    });
  });

  test(`Neutralizează caracterele speciale pentru ${field}`, () => {
    const result = buildFilter({
      [field]: "Test (15.6)+",
    });

    assert.deepEqual(result, {
      [field]: {
        $regex: "Test \\(15\\.6\\)\\+",
        $options: "i",
      },
    });
  });
}

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină toate filtrele directe", () => {
  const result = buildFilter({
    id: "0853",
    type: "Laptop",
    category: "Sisteme-it",
    model: "ThinkPad",
    series: "SN123",
  });

  assert.deepEqual(result, {
    id: {
      $regex: "0853",
      $options: "i",
    },
    type: "Laptop",
    category: "Sisteme-it",
    model: {
      $regex: "ThinkPad",
      $options: "i",
    },
    series: {
      $regex: "SN123",
      $options: "i",
    },
  });
});

test("Combină categoria cu modelul echipamentului", () => {
  const result = buildFilter({
    category: "Sisteme-it",
    model: "Lenovo",
  });

  assert.deepEqual(result, {
    category: "Sisteme-it",
    model: {
      $regex: "Lenovo",
      $options: "i",
    },
  });
});

// ============================================================
// SEPARAREA RESPONSABILITĂȚILOR
// ============================================================

test("Ignoră filtrele de status și alocare", () => {
  assert.deepEqual(
    buildFilter({
      stockStatus: "Disponibil",
      assignmentMode: "mobile",
    }),
    {},
  );
});

test("Ignoră filtrele entităților asociate", () => {
  assert.deepEqual(
    buildFilter({
      custodianId: "E001",
      custodianName: "Angajat Test",
      projectId: "PJ001",
      projectName: "Proiect Test",
      stockroomId: "G001",
      stockroomName: "Gestiune Test",
      originRoomId: "G002",
      ownerDepartmentId: "D001",
      ownerDepartmentName: "IT",
      departmentId: "D002",
      departmentName: "Tehnic",
      locationId: "L001",
      locationName: "Locație Test",
    }),
    {},
  );
});

test("Păstrează exclusiv filtrele directe dintr-o selecție mixtă", () => {
  const result = buildFilter({
    type: "Laptop",
    stockStatus: "Atribuit",
    assignmentMode: "mobile",
    projectId: "PJ001",
    ownerDepartmentId: "D001",
  });

  assert.deepEqual(result, {
    type: "Laptop",
  });
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică obiectul original primit", () => {
  const filters = Object.freeze({
    id: "CIT001",
    model: "Laptop (15.6)",
    type: "Laptop",
  });

  const original = { ...filters };

  buildFilter(filters);

  assert.deepEqual(filters, original);
});

test("Ignoră proprietățile necunoscute", () => {
  const result = buildFilter({
    type: "Laptop",
    unknownField: "Test",
  });

  assert.deepEqual(result, {
    type: "Laptop",
  });
});
