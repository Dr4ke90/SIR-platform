import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

const { enrichEquipmentList } = loadModule(
  "src/features/equipment/server/utils/enrichEquipmentList.ts",
);

// Construim dicționarele sintetice ale relațiilor.
function createRelations() {
  return {
    employees: new Map([["E001", "Angajat Test"]]),

    projects: new Map([["P001", "Proiect Test"]]),

    stockrooms: new Map([
      [
        "G001",
        {
          id: "G001",
          name: "Gestiune Test",
          departmentId: "D002",
          locationId: "L002",
        },
      ],
    ]),

    departments: new Map([
      ["D001", "Departament proprietar"],
      ["D002", "Departament operațional"],
    ]),

    locations: new Map([
      ["L001", "Locație echipament"],
      ["L002", "Locație gestiune"],
    ]),
  };
}

// Simplificăm testarea unui singur articol.
function enrich(item, statuses = new Map()) {
  return enrichEquipmentList([item], createRelations(), statuses)[0];
}

// ============================================================
// COMPLETAREA RELAȚIILOR
// ============================================================

test("Completează responsabilul și proiectul", () => {
  const result = enrich({
    custodianId: "E001",
    projectId: "P001",
  });

  assert.equal(result.custodianName, "Angajat Test");
  assert.equal(result.projectName, "Proiect Test");
});

test("Completează denumirea gestiunii", () => {
  const result = enrich({
    stockroomId: "G001",
  });

  assert.equal(result.stockroomName, "Gestiune Test");
});

test("Prioritizează departamentul gestiunii", () => {
  const result = enrich({
    stockroomId: "G001",
    departmentId: "D001",
  });

  assert.equal(result.departmentName, "Departament operațional");
});

test("Păstrează departamentul proprietar independent", () => {
  const result = enrich({
    stockroomId: "G001",
    ownerDepartmentId: "D001",
  });

  assert.equal(result.ownerDepartmentName, "Departament proprietar");

  assert.equal(result.departmentName, "Departament operațional");
});

test("Utilizează departamentul propriu fără gestiune", () => {
  const result = enrich({
    departmentId: "D001",
  });

  assert.equal(result.departmentName, "Departament proprietar");
});

test("Ascunde responsabilul fictiv și proiectul său", () => {
  const result = enrich({
    custodianId: "E0000",
    projectId: "P001",
  });

  assert.equal(result.custodianName, "-");
  assert.equal(result.projectName, "-");
});

test("Gestionează relațiile inexistente", () => {
  const result = enrich({});

  assert.equal(result.custodianName, "-");
  assert.equal(result.projectName, "-");
  assert.equal(result.stockroomName, "—");
  assert.equal(result.departmentName, "—");
  assert.equal(result.ownerDepartmentName, "—");
});

// ============================================================
// ECHIPAMENTE PIERDUTE
// ============================================================

test("Completează statusul anterior pierderii", () => {
  const result = enrich(
    {
      id: "A",
      stockStatus: "Pierdut",
    },
    new Map([["A", "Atribuit"]]),
  );

  assert.equal(result.statusBeforeLoss, "Atribuit");
});

test("Returnează null pentru pierderi fără istoric valid", () => {
  const result = enrich({
    id: "A",
    stockStatus: "Pierdut",
  });

  assert.equal(result.statusBeforeLoss, null);
});

test("Ignoră statusul anterior pentru echipamente nepierdute", () => {
  const result = enrich(
    {
      id: "A",
      stockStatus: "Disponibil",
    },
    new Map([["A", "Defect"]]),
  );

  assert.equal(result.statusBeforeLoss, undefined);
});

// ============================================================
// INTEGRITATEA REZULTATELOR
// ============================================================

test("Păstrează ordinea stabilită de MongoDB", () => {
  const result = enrichEquipmentList(
    [{ id: "C" }, { id: "A" }, { id: "B" }],
    createRelations(),
    new Map(),
  );

  assert.deepEqual(
    Array.from(result, (item) => item.id),
    ["C", "A", "B"],
  );
});

test("Păstrează numărul articolelor", () => {
  const equipment = Array.from({ length: 100 }, (_, index) => ({
    id: `TEST${index}`,
  }));

  const result = enrichEquipmentList(equipment, createRelations(), new Map());

  assert.equal(result.length, 100);
});

test("Nu modifică documentul original", () => {
  const item = Object.freeze({
    id: "A",
    custodianId: "E001",
  });

  enrich(item);

  assert.equal(Object.hasOwn(item, "custodianName"), false);
});

test("Exclude proprietățile interne și voluminoase", () => {
  const result = enrich({
    _id: "INTERNAL",
    id: "TEST001",
    stockHistory: [],
    notes: [],
    logs: [],
    pvRef: [],
    createdBy: "USER001",
    __v: 1,
  });

  for (const field of [
    "_id",
    "stockHistory",
    "notes",
    "logs",
    "pvRef",
    "createdBy",
    "__v",
  ]) {
    assert.equal(Object.hasOwn(result, field), false);
  }
});

test("Returnează o listă goală pentru o pagină goală", () => {
  const result = enrichEquipmentList([], createRelations(), new Map());

  assert.equal(result.length, 0);
});

test("Lista paginată exclude informațiile despre locație", () => {
  const result = enrich({
    stockroomId: "G001",
    locationId: "L001",
  });

  // Locația este disponibilă exclusiv în fișa individuală.
  assert.equal(Object.hasOwn(result, "locationName"), false);
  assert.equal(Object.hasOwn(result, "locationId"), false);

  // Gestiunea administrativă rămâne disponibilă în inventar.
  assert.equal(result.stockroomId, "G001");
});
