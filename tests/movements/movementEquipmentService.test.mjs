import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementEquipmentService } from "../helpers/loadMovementEquipmentService.mjs";

import {
  createEquipment,
  createTablet,
  createPhone,
  createAssignedEquipment,
  createDefectiveEquipment,
  createAssignedDefectiveEquipment,
  createServiceEquipment,
  createScrappedEquipment,
  createUnclassifiedEquipment,
  createLegacyAssignedEquipment,
  createMovementInputItem,
  createReturnInputItem,
  createEquipmentFixtures,
} from "../fixtures/movementEquipmentFixtures.mjs";

import { createActiveSession } from "../fixtures/movementParticipantFixtures.mjs";

// Încărcăm serviciul cu echipamentele sintetice.
function createService(overrides = {}) {
  return loadMovementEquipmentService({
    equipment: createEquipmentFixtures(),
    ...overrides,
  });
}

// Verificăm clasa erorii, codul HTTP și câmpul afectat.
async function expectMovementError(service, callback, status, field) {
  await assert.rejects(callback, (error) => {
    assert.ok(error instanceof service.MovementError);
    assert.equal(error.status, status);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// IDENTIFICAREA ECHIPAMENTELOR
// ============================================================

const equipmentCases = [
  ["echipament IT", createEquipment],
  ["tabletă", createTablet],
  ["telefon", createPhone],
  ["echipament atribuit", createAssignedEquipment],
  ["echipament defect", createDefectiveEquipment],
  ["echipament atribuit și defect", createAssignedDefectiveEquipment],
  ["echipament în service", createServiceEquipment],
  ["echipament casat", createScrappedEquipment],
  ["echipament neclasificat", createUnclassifiedEquipment],
  ["echipament atribuit istoric", createLegacyAssignedEquipment],
];

for (const [label, factory] of equipmentCases) {
  test(`Identifică un ${label}`, async () => {
    const service = createService();
    const equipment = factory();

    const result = await service.resolveMovementEquipment(
      [
        createMovementInputItem({
          equipmentId: equipment.id,
        }),
      ],
      createActiveSession(),
    );

    assert.equal(result.length, 1);
    assert.deepEqual(result[0], equipment);
  });
}

// ============================================================
// ÎNCĂRCAREA MAI MULTOR ECHIPAMENTE
// ============================================================

test("Identifică simultan echipamente IT, tablete și telefoane", async () => {
  const service = createService();

  const items = [
    createMovementInputItem({ equipmentId: "CIT0001" }),
    createMovementInputItem({ equipmentId: "CTB0001" }),
    createMovementInputItem({ equipmentId: "CTM0001" }),
  ];

  const result = await service.resolveMovementEquipment(
    items,
    createActiveSession(),
  );

  assert.equal(result.length, 3);

  assert.equal(result[0].id, "CIT0001");
  assert.equal(result[1].id, "CTB0001");
  assert.equal(result[2].id, "CTM0001");
});

test("Încarcă toate echipamentele printr-un singur apel", async () => {
  const service = createService();

  const items = createEquipmentFixtures().map((equipment) =>
    createMovementInputItem({
      equipmentId: equipment.id,
    }),
  );

  const result = await service.resolveMovementEquipment(
    items,
    createActiveSession(),
  );

  assert.equal(result.length, items.length);
  assert.equal(service.calls.assets.length, 1);
});

test("Transmite repository-ului identificatorii solicitați", async () => {
  const service = createService();

  const items = [
    createMovementInputItem({ equipmentId: "CTB0001" }),
    createMovementInputItem({ equipmentId: "CTM0001" }),
  ];

  await service.resolveMovementEquipment(items, createActiveSession());

  assert.deepEqual(service.calls.assets[0].ids, ["CTB0001", "CTM0001"]);
});

test("Returnează exclusiv echipamentele solicitate", async () => {
  const service = createService();

  const result = await service.resolveMovementEquipment(
    [
      createMovementInputItem({
        equipmentId: "CTB0001",
      }),
    ],
    createActiveSession(),
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].id, "CTB0001");
});

// ============================================================
// PĂSTRAREA ORDINII ECHIPAMENTELOR
// ============================================================

test("Reconstruiește ordinea echipamentelor din formular", async () => {
  const service = createService({
    equipment: [createPhone(), createTablet(), createEquipment()],
  });

  const items = [
    createMovementInputItem({ equipmentId: "CIT0001" }),
    createMovementInputItem({ equipmentId: "CTB0001" }),
    createMovementInputItem({ equipmentId: "CTM0001" }),
  ];

  const result = await service.resolveMovementEquipment(
    items,
    createActiveSession(),
  );

  assert.deepEqual(
    Array.from(result, (item) => item.id),
    ["CIT0001", "CTB0001", "CTM0001"],
  );
});

test("Păstrează ordinea unei liste extinse de echipamente", async () => {
  const service = createService();

  const equipment = createEquipmentFixtures().reverse();

  const items = equipment.map((item) =>
    createMovementInputItem({
      equipmentId: item.id,
    }),
  );

  const result = await service.resolveMovementEquipment(
    items,
    createActiveSession(),
  );

  assert.deepEqual(
    Array.from(result, (item) => item.id),
    equipment.map((item) => item.id),
  );
});

// ============================================================
// LISTE INVALIDE ȘI DUPLICATE
// ============================================================

test("Respinge o listă goală înainte de accesarea repository-ului", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () => service.resolveMovementEquipment([], createActiveSession()),
    400,
    "items",
  );

  assert.equal(service.calls.assets.length, 0);
});

test("Respinge echipamentele duplicate din formular", async () => {
  const service = createService();

  const items = [createMovementInputItem(), createMovementInputItem()];

  await expectMovementError(
    service,
    () => service.resolveMovementEquipment(items, createActiveSession()),
    400,
    "items",
  );

  assert.equal(service.calls.assets.length, 0);
});

test("Respinge identificatorii duplicați din inventar", async () => {
  const service = createService({
    equipment: [createEquipment(), createEquipment({ series: "ALTA-SERIE" })],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveMovementEquipment(
        [createMovementInputItem()],
        createActiveSession(),
      ),
    409,
    "items",
  );

  assert.equal(service.calls.assets.length, 1);
});

// ============================================================
// ECHIPAMENTE INEXISTENTE
// ============================================================

test("Respinge un echipament inexistent", async () => {
  const service = createService();

  const items = [createMovementInputItem({ equipmentId: "CIT9999" })];

  await expectMovementError(
    service,
    () => service.resolveMovementEquipment(items, createActiveSession()),
    404,
    "items.0.equipmentId",
  );
});

test("Identifică poziția echipamentului inexistent", async () => {
  const service = createService();

  const items = [
    createMovementInputItem({ equipmentId: "CIT0001" }),
    createMovementInputItem({ equipmentId: "CTB9999" }),
    createMovementInputItem({ equipmentId: "CTM0001" }),
  ];

  await expectMovementError(
    service,
    () => service.resolveMovementEquipment(items, createActiveSession()),
    404,
    "items.1.equipmentId",
  );
});

test("Respinge cererea când inventarul este gol", async () => {
  const service = createService({
    equipment: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveMovementEquipment(
        [createMovementInputItem()],
        createActiveSession(),
      ),
    404,
    "items.0.equipmentId",
  );
});

// ============================================================
// INTEGRITATEA INFORMAȚIILOR TEHNICE
// ============================================================

test("Păstrează informațiile tehnice ale echipamentului", async () => {
  const service = createService();
  const equipment = createEquipment();

  const [result] = await service.resolveMovementEquipment(
    [createMovementInputItem()],
    createActiveSession(),
  );

  assert.equal(result.model, equipment.model);
  assert.equal(result.type, equipment.type);
  assert.equal(result.category, equipment.category);
  assert.equal(result.config, equipment.config);
  assert.equal(result.series, equipment.series);
});

test("Păstrează informațiile IMEI și SIM ale dispozitivelor mobile", async () => {
  const service = createService();

  const devices = [createTablet(), createPhone()];

  const items = devices.map((device) =>
    createMovementInputItem({
      equipmentId: device.id,
    }),
  );

  const result = await service.resolveMovementEquipment(
    items,
    createActiveSession(),
  );

  for (const [index, device] of devices.entries()) {
    assert.equal(result[index].imei, device.imei);
    assert.equal(result[index].simNo, device.simNo);
    assert.equal(result[index].simSn, device.simSn);
  }
});

test("Păstrează informațiile custodiei existente", async () => {
  const service = createService();
  const equipment = createAssignedEquipment();

  const [result] = await service.resolveMovementEquipment(
    [createReturnInputItem()],
    createActiveSession(),
  );

  assert.equal(result.custodianId, equipment.custodianId);
  assert.equal(result.projectId, equipment.projectId);
  assert.equal(result.departmentId, equipment.departmentId);
  assert.equal(result.locationId, equipment.locationId);
  assert.equal(result.originRoomId, equipment.originRoomId);
  assert.equal(result.stockStatus, equipment.stockStatus);
});

test("Folosește informațiile inventarului în locul valorilor trimise de client", async () => {
  const service = createService();

  const item = createMovementInputItem({
    model: "Model modificat",
    series: "SERIE-MODIFICATA",
    stockStatus: "Casat",
    custodianId: "E9999",
  });

  const [result] = await service.resolveMovementEquipment(
    [item],
    createActiveSession(),
  );

  assert.deepEqual(result, createEquipment());
});

// ============================================================
// TRANZACȚII ȘI ERORI TEHNICE
// ============================================================

test("Transmite aceeași sesiune MongoDB repository-ului", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.resolveMovementEquipment([createMovementInputItem()], session);

  assert.equal(service.calls.assets[0].session, session);
});

test("Propagă erorile tehnice ale repository-ului", async () => {
  const error = new Error("Eroare simulată la citire.");

  const service = createService({
    assetsError: error,
  });

  await assert.rejects(
    () =>
      service.resolveMovementEquipment(
        [createMovementInputItem()],
        createActiveSession(),
      ),
    (receivedError) => receivedError === error,
  );

  assert.equal(service.calls.assets.length, 1);
});

test("Nu modifică lista originală primită din formular", async () => {
  const service = createService();

  const items = [
    createMovementInputItem({ equipmentId: "CTM0001" }),
    createMovementInputItem({ equipmentId: "CIT0001" }),
  ];

  const original = structuredClone(items);

  await service.resolveMovementEquipment(items, createActiveSession());

  assert.deepEqual(items, original);
});
