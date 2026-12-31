import test from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { loadModule } from "../helpers/loadModule.mjs";

import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

import {
  createEmployee,
  createProject,
  createStockroom,
  createDepartment,
} from "../fixtures/movementParticipantFixtures.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR
// ============================================================

const assignmentTypes = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

const statusBeforeLoss = loadModule(
  "src/features/equipment/utils/getStatusBeforeLoss.ts",
);

const custodyRules = loadModule(
  "src/features/equipment/utils/custodyRules.ts",
  {
    "../types/equipmentAssignment.type": assignmentTypes,
    "@/features/equipment/utils/getStatusBeforeLoss": statusBeforeLoss,
  },
);

const trackedFields = loadModule(
  "src/features/equipment/constants/equipmentTrackedFields.ts",
);

const fieldChanges = loadModule(
  "src/features/logs/server/utils/getFieldChanges.ts",
  {
    "node:util": { isDeepStrictEqual },
  },
);

const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const { buildHandoverCustodyChange } = loadModule(
  "src/features/movements/server/builders/buildHandoverCustodyChange.ts",
  {
    "@/features/equipment/constants/equipmentTrackedFields": trackedFields,

    "@/features/equipment/utils/custodyRules": custodyRules,

    "@/features/equipment/types/equipmentAssignment.type": assignmentTypes,

    "@/features/logs/server/utils/getFieldChanges": fieldChanges,

    "@/features/movements/server/errors/MovementError": movementError,
  },
);

// ============================================================
// DATE SINTETICE
// ============================================================

// Construim un scenariu independent pentru fiecare test.
function createScenario() {
  const stockroom = createStockroom();
  const employee = createEmployee();
  const project = createProject();

  const equipment = createEquipment({
    stockroomId: stockroom.id,
    ownerDepartmentId: createDepartment().id,
    assignmentMode: null,
    stockStatus: "Disponibil",
    notes: "Notiță manuală",
  });

  const item = {
    equipmentId: equipment.id,
    assignmentMode: "mobile",
    condition: "Bun",
    notes: "Observație proces-verbal",

    // Gestiunea individuală a echipamentului.
    snapshot: {
      stockroomId: stockroom.id,
      stockroomName: stockroom.name,
    },
  };

  const document = {
    id: "P0001",
    type: "handover",
    operationId: "operation-test-001",
    createdBy: "U0001",
    date: new Date("2026-01-15T10:00:00.000Z"),

    source: {
      kind: "stockroom",
      stockroomId: stockroom.id,
    },

    destination: {
      kind: "employee",
      employeeId: employee.id,
      projectId: project.id,
    },

    items: [item],
  };

  return {
    equipment,
    item,
    document,
  };
}

// Verificăm erorile de business.
function expectMovementError(callback, status, field) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof movementError.MovementError);
    assert.equal(error.status, status);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// ACTUALIZAREA CUSTODIEI
// ============================================================

test("Stabilește statusul Atribuit", () => {
  const { equipment, item, document } = createScenario();

  const { values } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(values.stockStatus, "Atribuit");
});

test("Asociază responsabilul și proiectul selectat", () => {
  const { equipment, item, document } = createScenario();

  const { values } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(values.custodianId, document.destination.employeeId);

  assert.equal(values.projectId, document.destination.projectId);
});

test("Păstrează gestiunea administrativă", () => {
  const { equipment, item, document } = createScenario();

  const { values } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(values.stockroomId, equipment.stockroomId);
});

test("Nu modifică departamentul proprietar", () => {
  const { equipment, item, document } = createScenario();

  const { values, event } = buildHandoverCustodyChange(
    equipment,
    item,
    document,
  );

  assert.equal("ownerDepartmentId" in values, false);

  assert.equal(event.ownerDepartmentId, equipment.ownerDepartmentId);
});

for (const mode of ["mobile", "fixed"]) {
  test(`Stabilește corect alocarea ${mode}`, () => {
    const { equipment, item, document } = createScenario();

    item.assignmentMode = mode;

    const { values, event } = buildHandoverCustodyChange(
      equipment,
      item,
      document,
    );

    assert.equal(values.assignmentMode, mode);
    assert.equal(event.assignmentMode, mode);
  });
}

test("Nu asociază locația depozitului cu proiectul", () => {
  const { equipment, item, document } = createScenario();

  const { values } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(values.locationId, null);
  assert.equal(values.departmentId, null);
});

test("Înregistrează operatorul care efectuează predarea", () => {
  const { equipment, item, document } = createScenario();

  const { values } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(values.updatedBy, document.createdBy);
});

test("Păstrează intacte notițele manuale", () => {
  const { equipment, item, document } = createScenario();

  const { values, log } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal("notes" in values, false);

  assert.equal(
    log.changes.some((change) => change.field === "notes"),
    false,
  );

  assert.equal(equipment.notes, "Notiță manuală");
});

// ============================================================
// ISTORICUL GESTIUNII
// ============================================================

test("Construiește evenimentul de predare", () => {
  const { equipment, item, document } = createScenario();

  const { event } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(event.action, "Predare");
  assert.equal(event.from, "Disponibil");
  assert.equal(event.to, "Atribuit");
  assert.equal(event.documentId, document.id);
  assert.equal(event.actor, document.createdBy);
  assert.equal(event.at, document.date);
});

test("Istoricul păstrează referințele organizaționale", () => {
  const { equipment, item, document } = createScenario();

  const { event } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(event.stockroomId, equipment.stockroomId);
  assert.equal(event.employee, document.destination.employeeId);
  assert.equal(event.project, document.destination.projectId);
});

test("Istoricul și logul folosesc același operationId", () => {
  const { equipment, item, document } = createScenario();

  const { event, log } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(event.operationId, document.operationId);
  assert.equal(log.operationId, document.operationId);
});

// ============================================================
// LOGURILE MODIFICĂRILOR
// ============================================================

test("Generează logul individual al echipamentului", () => {
  const { equipment, item, document } = createScenario();

  const { log } = buildHandoverCustodyChange(equipment, item, document);

  assert.equal(log.entityType, "equipment");
  assert.equal(log.entityId, equipment.id);
  assert.equal(log.userId, document.createdBy);
});

test("Înregistrează exclusiv cele patru modificări efective", () => {
  const { equipment, item, document } = createScenario();

  const { log } = buildHandoverCustodyChange(equipment, item, document);

  const fields = Array.from(log.changes, (change) => change.field).sort();

  assert.deepEqual(fields, [
    "assignmentMode",
    "custodianId",
    "projectId",
    "stockStatus",
  ]);
});

test("Înregistrează valorile anterioare și noile valori", () => {
  const { equipment, item, document } = createScenario();

  const { log } = buildHandoverCustodyChange(equipment, item, document);

  const status = log.changes.find((change) => change.field === "stockStatus");

  const custodian = log.changes.find(
    (change) => change.field === "custodianId",
  );

  assert.equal(status.oldValue, "Disponibil");
  assert.equal(status.newValue, "Atribuit");

  assert.equal(custodian.oldValue, null);

  assert.equal(custodian.newValue, document.destination.employeeId);
});

test("Nu generează loguri redundante pentru câmpurile absente", () => {
  const { equipment, item, document } = createScenario();

  // Simulăm un document istoric fără aceste proprietăți.
  delete equipment.departmentId;
  delete equipment.locationId;

  const { log } = buildHandoverCustodyChange(equipment, item, document);

  const fields = log.changes.map((change) => change.field);

  assert.equal(fields.includes("departmentId"), false);
  assert.equal(fields.includes("locationId"), false);
  assert.equal(fields.includes("stockroomId"), false);
  assert.equal(fields.includes("updatedBy"), false);
});

test("Înregistrează eliminarea valorilor operaționale vechi", () => {
  const { equipment, item, document } = createScenario();

  equipment.departmentId = "D-OLD";
  equipment.locationId = "L-OLD";

  const { log } = buildHandoverCustodyChange(equipment, item, document);

  for (const field of ["departmentId", "locationId"]) {
    const change = log.changes.find((entry) => entry.field === field);

    assert.ok(change);
    assert.equal(change.oldValue, equipment[field]);
    assert.equal(change.newValue, null);
  }
});

// ============================================================
// VALIDĂRI ȘI INTEGRITATE
// ============================================================

test("Respinge identificatorii de echipament diferiți", () => {
  const { equipment, item, document } = createScenario();

  item.equipmentId = "CIT9999";

  expectMovementError(
    () => buildHandoverCustodyChange(equipment, item, document),
    409,
    "items",
  );
});

test("Respinge modificarea gestiunii prin predare", () => {
  const { equipment, item, document } = createScenario();

  item.snapshot.stockroomId = "ALTA-GESTIUNE";

  expectMovementError(
    () => buildHandoverCustodyChange(equipment, item, document),
    409,
    "items",
  );
});

test("Respinge predarea unui echipament fără gestiune", () => {
  const { equipment, item, document } = createScenario();

  equipment.stockroomId = null;

  expectMovementError(
    () => buildHandoverCustodyChange(equipment, item, document),
    409,
    "items",
  );
});

test("Respinge predarea fără proiect", () => {
  const { equipment, item, document } = createScenario();

  document.destination.projectId = null;

  expectMovementError(
    () => buildHandoverCustodyChange(equipment, item, document),
    400,
    "destination.projectId",
  );
});

test("Nu modifică obiectele originale", () => {
  const { equipment, item, document } = createScenario();

  const originalEquipment = structuredClone(equipment);
  const originalItem = structuredClone(item);
  const originalDocument = structuredClone(document);

  buildHandoverCustodyChange(equipment, item, document);

  assert.deepEqual(equipment, originalEquipment);
  assert.deepEqual(item, originalItem);
  assert.deepEqual(document, originalDocument);
});
