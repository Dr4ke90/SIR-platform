import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm statusurile definite în aplicație.
const { statuses } = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

// Încărcăm funcția într-un context izolat.
const { buildEquipmentColumnFilters } = loadModule(
  "src/features/equipment/client/utils/buildEquipmentColumnFilters.ts",
  {
    "@/features/equipment/types/equipmentAssignment.type": {
      statuses,
    },
  },
);

// Normalizăm obiectul returnat din contextul izolat.
function build(filters) {
  return { ...buildEquipmentColumnFilters(filters) };
}

// ============================================================
// FILTRE TEXTUALE ȘI RELAȚIONALE
// ============================================================

const textFields = [
  "id",
  "type",
  "model",
  "series",
  "custodianName",
  "projectName",
  "stockroomName",
  "ownerDepartmentName",
  "departmentName",
  "locationName",
];

for (const field of textFields) {
  test(`Acceptă filtrul ${field}`, () => {
    const result = build([{ id: field, value: "Test" }]);

    assert.deepEqual(result, {
      [field]: "Test",
    });
  });

  test(`Elimină spațiile exterioare pentru ${field}`, () => {
    const result = build([{ id: field, value: "  Valoare Test  " }]);

    assert.deepEqual(result, {
      [field]: "Valoare Test",
    });
  });
}

// ============================================================
// STATUSURILE ECHIPAMENTELOR
// ============================================================

for (const status of [...statuses, "Neclasificat"]) {
  test(`Acceptă statusul ${status}`, () => {
    const result = build([{ id: "stockStatus", value: status }]);

    assert.deepEqual(result, {
      stockStatus: status,
    });
  });
}

test("Ignoră statusurile necunoscute", () => {
  const result = build([{ id: "stockStatus", value: "Status invalid" }]);

  assert.deepEqual(result, {});
});

// ============================================================
// MODURILE DE ALOCARE
// ============================================================

const assignmentModes = ["mobile", "fixed", "unspecified", "none"];

for (const mode of assignmentModes) {
  test(`Acceptă modul de alocare ${mode}`, () => {
    const result = build([{ id: "assignmentMode", value: mode }]);

    assert.deepEqual(result, {
      assignmentMode: mode,
    });
  });
}

test("Ignoră modurile de alocare necunoscute", () => {
  const result = build([{ id: "assignmentMode", value: "invalid" }]);

  assert.deepEqual(result, {});
});

test("Ignoră etichetele traduse ale modurilor de alocare", () => {
  const result = build([{ id: "assignmentMode", value: "Mobilă" }]);

  assert.deepEqual(result, {});
});

// ============================================================
// VALORI INVALIDE ȘI CÂMPURI NECUNOSCUTE
// ============================================================

test("Returnează un obiect gol pentru o selecție goală", () => {
  assert.deepEqual(build([]), {});
});

const invalidValues = ["", "   ", null, undefined, 123, true, false, [], {}];

for (const value of invalidValues) {
  test(`Ignoră valoarea incompatibilă ${JSON.stringify(value)}`, () => {
    const result = build([{ id: "model", value }]);

    assert.deepEqual(result, {});
  });
}

test("Ignoră coloanele necunoscute", () => {
  const result = build([
    { id: "unknownField", value: "Test" },
    { id: "createdBy", value: "Test" },
    { id: "notes", value: "Test" },
    { id: "group", value: "Test" },
  ]);

  assert.deepEqual(result, {});
});

// ============================================================
// COMBINAREA FILTRELOR
// ============================================================

test("Combină filtrele textuale, relaționale și calculate", () => {
  const result = build([
    { id: "model", value: "  Laptop Test  " },
    { id: "stockStatus", value: "Atribuit" },
    { id: "assignmentMode", value: "mobile" },
    { id: "departmentName", value: "IT" },
    { id: "projectName", value: "Proiect Test" },
  ]);

  assert.deepEqual(result, {
    model: "Laptop Test",
    stockStatus: "Atribuit",
    assignmentMode: "mobile",
    departmentName: "IT",
    projectName: "Proiect Test",
  });
});

test("Păstrează filtrele valide când există și valori invalide", () => {
  const result = build([
    { id: "model", value: "Test" },
    { id: "series", value: "   " },
    { id: "stockStatus", value: "Invalid" },
    { id: "assignmentMode", value: "fixed" },
    { id: "unknown", value: "Test" },
  ]);

  assert.deepEqual(result, {
    model: "Test",
    assignmentMode: "fixed",
  });
});

test("Nu modifică filtrele originale ale tabelului", () => {
  const filters = [
    { id: "model", value: "  Test  " },
    { id: "stockStatus", value: "Disponibil" },
  ];

  const original = structuredClone(filters);

  build(filters);

  assert.deepEqual(filters, original);
});
