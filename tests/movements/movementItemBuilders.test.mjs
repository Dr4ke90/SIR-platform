import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

// ============================================================
// ÎNCĂRCAREA MODULELOR
// ============================================================

const buildersPath = "src/features/movements/server/builders";
const buildersAlias = "@/features/movements/server/builders";

const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const snapshotBuilder = loadModule(
  `${buildersPath}/buildMovementItemSnapshot.ts`,
);

const baseBuilder = loadModule(`${buildersPath}/buildBaseMovementItem.ts`, {
  "@/features/movements/server/errors/MovementError": movementError,
  [`${buildersAlias}/buildMovementItemSnapshot`]: snapshotBuilder,
});

// Folosim aceleași dependențe pentru constructorii specializați.
const dependencies = {
  "@/features/movements/server/errors/MovementError": movementError,
  [`${buildersAlias}/buildBaseMovementItem`]: baseBuilder,
};

const { buildHandoverMovementItem } = loadModule(
  `${buildersPath}/buildHandoverMovementItem.ts`,
  dependencies,
);

const { buildReturnMovementItem } = loadModule(
  `${buildersPath}/buildReturnMovementItem.ts`,
  dependencies,
);

const { buildTransferMovementItem } = loadModule(
  `${buildersPath}/buildTransferMovementItem.ts`,
  dependencies,
);

const { buildMovementItemSnapshot } = snapshotBuilder;
const { buildBaseMovementItem } = baseBuilder;
const { MovementError } = movementError;

// ============================================================
// DATE SINTETICE
// ============================================================

// Generăm un articol pentru procesul-verbal.
function createItem(overrides = {}) {
  return {
    equipmentId: "CIT0001",
    condition: "Bun",
    notes: "Observație test",
    ...overrides,
  };
}

// Verificăm erorile specifice articolelor.
function expectItemError(callback, status) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, status);
    assert.equal(error.field, "items");

    return true;
  });
}

// ============================================================
// SNAPSHOT ECHIPAMENT
// ============================================================

test("Construiește snapshot-ul tehnic al echipamentului", () => {
  const equipment = createEquipment();

  const result = buildMovementItemSnapshot(equipment);

  assert.deepEqual(structuredClone(result), {
    type: equipment.type,
    category: equipment.category,
    model: equipment.model,
    series: equipment.series,
    config: equipment.config,
    stockroomId: equipment.stockroomId?.trim() || null,
    stockroomName: null,
    assignmentMode: null,
  });
});

test("Include proprietățile specifice dispozitivelor mobile", () => {
  const equipment = createEquipment({
    type: "Tabletă",
    imei: "IMEI-TEST",
    simNo: "SIM-TEST",
    simSn: "SERIE-SIM-TEST",
  });

  const result = buildMovementItemSnapshot(equipment);

  assert.equal(result.imei, equipment.imei);
  assert.equal(result.simNo, equipment.simNo);
  assert.equal(result.simSn, equipment.simSn);
});

test("Exclude proprietățile mobile inexistente", () => {
  const result = buildMovementItemSnapshot(createEquipment());

  assert.equal("imei" in result, false);
  assert.equal("simNo" in result, false);
  assert.equal("simSn" in result, false);
});

test("Normalizează seria și configurația inexistente", () => {
  const equipment = createEquipment({
    series: undefined,
    config: undefined,
  });

  const result = buildMovementItemSnapshot(equipment);

  assert.equal(result.series, "");
  assert.equal(result.config, "");
});

test("Păstrează modul de alocare anterior", () => {
  const equipment = createEquipment({
    assignmentMode: "fixed",
  });

  const result = buildMovementItemSnapshot(equipment);

  assert.equal(result.assignmentMode, "fixed");
});

test("Exclude proprietățile interne ale echipamentului", () => {
  const equipment = createEquipment({
    price: 1000,
    notes: ["Notiță internă"],
    logs: [],
    stockHistory: [],
    createdBy: "U0001",
  });

  const result = buildMovementItemSnapshot(equipment);

  for (const field of [
    "price",
    "notes",
    "logs",
    "stockHistory",
    "createdBy",
    "custodianId",
    "projectId",
  ]) {
    assert.equal(field in result, false);
  }
});

test("Snapshot-ul rămâne independent de modificările ulterioare", () => {
  const equipment = createEquipment();

  const result = buildMovementItemSnapshot(equipment);
  const original = structuredClone(result);

  equipment.model = "Model modificat";
  equipment.series = "Serie modificată";
  equipment.config = "Configurație modificată";

  assert.deepEqual(structuredClone(result), original);
});

// ============================================================
// ARTICOL DE BAZĂ
// ============================================================

test("Construiește proprietățile comune ale articolului", () => {
  const equipment = createEquipment();
  const item = createItem();

  const result = buildBaseMovementItem(equipment, item);

  assert.equal(result.equipmentId, equipment.id);
  assert.equal(result.condition, item.condition);
  assert.equal(result.notes, item.notes);
  assert.equal(result.snapshot.model, equipment.model);
  assert.equal("assignmentMode" in result, false);
});

test("Respinge identificatorii de echipament diferiți", () => {
  const equipment = createEquipment();

  const item = createItem({
    equipmentId: "CIT9999",
  });

  expectItemError(() => buildBaseMovementItem(equipment, item), 409);
});

test("Omite observațiile inexistente", () => {
  const result = buildBaseMovementItem(
    createEquipment(),
    createItem({ notes: undefined }),
  );

  assert.equal("notes" in result, false);
});

test("Nu modifică echipamentul sau articolul primit", () => {
  const equipment = createEquipment();
  const item = createItem();

  const originalEquipment = structuredClone(equipment);
  const originalItem = structuredClone(item);

  buildBaseMovementItem(equipment, item);

  assert.deepEqual(equipment, originalEquipment);
  assert.deepEqual(item, originalItem);
});

// ============================================================
// PREDARE
// ============================================================

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Predarea stabilește alocarea ${assignmentMode}`, () => {
    const equipment = createEquipment();

    const item = createItem({
      assignmentMode,
    });

    const result = buildHandoverMovementItem(equipment, item);

    assert.equal(result.assignmentMode, assignmentMode);
    assert.equal(result.snapshot.assignmentMode, null);
    assert.equal(result.equipmentId, equipment.id);
  });
}

test("Predarea ignoră proprietățile suplimentare transmise", () => {
  const item = createItem({
    assignmentMode: "mobile",
    returnStatus: "Defect",
    defectReason: "Motiv test",
    snapshot: {
      model: "Model fals",
    },
  });

  const equipment = createEquipment();

  const result = buildHandoverMovementItem(equipment, item);

  assert.equal(result.snapshot.model, equipment.model);
  assert.equal("returnStatus" in result, false);
  assert.equal("defectReason" in result, false);
});

// ============================================================
// RETUR
// ============================================================

test("Returul disponibil elimină alocarea activă", () => {
  const equipment = createEquipment({
    assignmentMode: "mobile",
  });

  const item = createItem({
    returnStatus: "Disponibil",
  });

  const result = buildReturnMovementItem(equipment, item);

  assert.equal(result.returnStatus, "Disponibil");
  assert.equal(result.assignmentMode, null);
  assert.equal(result.snapshot.assignmentMode, "mobile");
  assert.equal("defectReason" in result, false);
});

test("Returul defect păstrează motivul defecțiunii", () => {
  const equipment = createEquipment({
    assignmentMode: "fixed",
  });

  const item = createItem({
    returnStatus: "Defect",
    defectReason: "Ecran deteriorat",
  });

  const result = buildReturnMovementItem(equipment, item);

  assert.equal(result.returnStatus, "Defect");
  assert.equal(result.defectReason, "Ecran deteriorat");
  assert.equal(result.assignmentMode, null);
  assert.equal(result.snapshot.assignmentMode, "fixed");
});

test("Normalizează motivul defecțiunii", () => {
  const item = createItem({
    returnStatus: "Defect",
    defectReason: "   Ecran deteriorat   ",
  });

  const result = buildReturnMovementItem(createEquipment(), item);

  assert.equal(result.defectReason, "Ecran deteriorat");
});

test("Respinge motivul defecțiunii format doar din spații", () => {
  const item = createItem({
    returnStatus: "Defect",
    defectReason: "   ",
  });

  expectItemError(() => buildReturnMovementItem(createEquipment(), item), 400);
});

// ============================================================
// TRANSFERURI
// ============================================================

for (const assignmentMode of ["mobile", "fixed", null]) {
  test(`Transferul păstrează alocarea ${assignmentMode}`, () => {
    const equipment = createEquipment({
      assignmentMode,
    });

    const result = buildTransferMovementItem(equipment, createItem());

    assert.equal(result.assignmentMode, assignmentMode);
    assert.equal(result.snapshot.assignmentMode, assignmentMode);
  });
}

test("Transferul ignoră modificarea alocării din formular", () => {
  const equipment = createEquipment({
    assignmentMode: "fixed",
  });

  const item = createItem({
    assignmentMode: "mobile",
  });

  const result = buildTransferMovementItem(equipment, item);

  assert.equal(result.assignmentMode, "fixed");
});

// ============================================================
// INTEGRITATEA IDENTIFICATORILOR
// ============================================================

for (const [name, builder, properties] of [
  ["predare", buildHandoverMovementItem, { assignmentMode: "mobile" }],
  ["retur", buildReturnMovementItem, { returnStatus: "Disponibil" }],
  ["transfer", buildTransferMovementItem, {}],
]) {
  test(`Respinge echipamentul incorect la ${name}`, () => {
    const item = createItem({
      equipmentId: "CIT9999",
      ...properties,
    });

    expectItemError(() => builder(createEquipment(), item), 409);
  });
}

// ============================================================
// GESTIUNEA ECHIPAMENTULUI ÎN SNAPSHOT
// ============================================================

test("Include identificatorul și denumirea gestiunii", () => {
  const equipment = createEquipment({
    stockroomId: "G001",
  });

  const stockroomNames = new Map([["G001", "Echipamente IT"]]);

  const result = buildMovementItemSnapshot(equipment, stockroomNames);

  assert.equal(result.stockroomId, "G001");
  assert.equal(result.stockroomName, "Echipamente IT");
});

test("Identifică individual gestiunile echipamentelor", () => {
  const stockroomNames = new Map([
    ["G001", "Echipamente IT"],
    ["G002", "Tablete"],
  ]);

  const laptop = createEquipment({
    id: "CIT0001",
    stockroomId: "G001",
  });

  const tablet = createEquipment({
    id: "CTB0001",
    stockroomId: "G002",
  });

  const first = buildMovementItemSnapshot(laptop, stockroomNames);
  const second = buildMovementItemSnapshot(tablet, stockroomNames);

  assert.equal(first.stockroomId, "G001");
  assert.equal(first.stockroomName, "Echipamente IT");

  assert.equal(second.stockroomId, "G002");
  assert.equal(second.stockroomName, "Tablete");
});

test("Normalizează identificatorul gestiunii", () => {
  const equipment = createEquipment({
    stockroomId: "  G001  ",
  });

  const stockroomNames = new Map([["G001", "Echipamente IT"]]);

  const result = buildMovementItemSnapshot(equipment, stockroomNames);

  assert.equal(result.stockroomId, "G001");
  assert.equal(result.stockroomName, "Echipamente IT");
});

test("Păstrează identificatorul dacă denumirea lipsește", () => {
  const equipment = createEquipment({
    stockroomId: "G001",
  });

  const result = buildMovementItemSnapshot(equipment, new Map());

  assert.equal(result.stockroomId, "G001");
  assert.equal(result.stockroomName, null);
});

test("Acceptă echipamente istorice fără gestiune", () => {
  const equipment = createEquipment({
    stockroomId: undefined,
  });

  const result = buildMovementItemSnapshot(equipment);

  assert.equal(result.stockroomId, null);
  assert.equal(result.stockroomName, null);
});

test("Normalizează gestiunile formate exclusiv din spații", () => {
  const equipment = createEquipment({
    stockroomId: "   ",
  });

  const result = buildMovementItemSnapshot(equipment);

  assert.equal(result.stockroomId, null);
  assert.equal(result.stockroomName, null);
});

test("Păstrează denumirea istorică după redenumirea gestiunii", () => {
  const equipment = createEquipment({
    stockroomId: "G001",
  });

  const stockroomNames = new Map([["G001", "Echipamente IT"]]);

  const result = buildMovementItemSnapshot(equipment, stockroomNames);

  // Simulăm redenumirea ulterioară a gestiunii.
  stockroomNames.set("G001", "Departament IT");

  assert.equal(result.stockroomName, "Echipamente IT");
});

test("Păstrează gestiunea istorică după un transfer ulterior", () => {
  const equipment = createEquipment({
    stockroomId: "G001",
  });

  const stockroomNames = new Map([
    ["G001", "Echipamente IT"],
    ["G002", "Tablete"],
  ]);

  const result = buildMovementItemSnapshot(equipment, stockroomNames);

  // Simulăm transferul ulterior în altă gestiune.
  equipment.stockroomId = "G002";

  assert.equal(result.stockroomId, "G001");
  assert.equal(result.stockroomName, "Echipamente IT");
});
