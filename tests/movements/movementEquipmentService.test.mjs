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
  createMobileAssignedEquipment,
  createFixedAssignedEquipment,
  createPendingDisposalEquipment,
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
  assert.equal(result.stockroomId, equipment.stockroomId);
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

// ============================================================
// ELIGIBILITATEA ECHIPAMENTELOR PENTRU MIȘCĂRI
// ============================================================

// Tipurile de mișcări implementate în prezent.
const eligibilityMovementTypes = [
  "handover",
  "return",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
];

// Definim independent operațiunile așteptate pentru fiecare
// situație a echipamentului.
const eligibilityCases = [
  {
    label: "Disponibil",
    factory: createEquipment,
    allowed: ["handover", "stockroomTransfer"],
  },
  {
    label: "Atribuit cu alocare mobilă",
    factory: createMobileAssignedEquipment,
    allowed: [
      "return",
      "employeeTransfer",
      "locationTransfer",
      "projectTransfer",
    ],
  },
  {
    label: "Atribuit cu alocare fixă",
    factory: createFixedAssignedEquipment,
    allowed: ["return", "locationTransfer", "responsibilityTransfer"],
  },
  {
    label: "Atribuit fără mod de alocare",
    factory: createAssignedEquipment,
    allowed: ["return"],
  },
  {
    label: "Atribuit istoric",
    factory: createLegacyAssignedEquipment,
    allowed: ["return"],
  },
  {
    label: "Defect în gestiune",
    factory: createDefectiveEquipment,
    allowed: ["stockroomTransfer"],
  },
  {
    label: "Defect atribuit istoric",
    factory: createAssignedDefectiveEquipment,
    allowed: ["return"],
  },
  {
    label: "În service",
    factory: createServiceEquipment,
    allowed: [],
  },
  {
    label: "De casat",
    factory: createPendingDisposalEquipment,
    allowed: ["stockroomTransfer"],
  },
  {
    label: "Casat",
    factory: createScrappedEquipment,
    allowed: [],
  },
  {
    label: "Neclasificat",
    factory: createUnclassifiedEquipment,
    allowed: [],
  },
];

// Testăm fiecare combinație dintre situația echipamentului
// și tipul de mișcare solicitat.
for (const { label, factory, allowed } of eligibilityCases) {
  for (const type of eligibilityMovementTypes) {
    const permitted = allowed.includes(type);

    test(`${label} — ${permitted ? "permite" : "respinge"} ${type}`, () => {
      const service = createService();
      const equipment = factory();

      const validate = () =>
        service.validateMovementEquipmentEligibility(type, [equipment]);

      if (permitted) {
        assert.doesNotThrow(validate);
        return;
      }

      assert.throws(validate, (error) => {
        assert.ok(error instanceof service.MovementError);
        assert.equal(error.status, 409);
        assert.equal(error.field, "items.0.equipmentId");

        return true;
      });
    });
  }
}

// ============================================================
// INTEGRITATEA CUSTODIEI
// ============================================================

test("Respinge validarea unei liste goale", () => {
  const service = createService();

  assert.throws(
    () => service.validateMovementEquipmentEligibility("handover", []),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 400);
      assert.equal(error.field, "items");

      return true;
    },
  );
});

test("Permite returul unui echipament cu gestiune permanentă", () => {
  const service = createService();

  const equipment = createMobileAssignedEquipment({
    stockroomId: "G0001",
  });

  // Echipamentul atribuit își păstrează gestiunea administrativă.
  assert.doesNotThrow(() =>
    service.validateMovementEquipmentEligibility("return", [equipment]),
  );
});

test("Respinge echipamentul disponibil fără gestiune", () => {
  const service = createService();

  const equipment = createEquipment({
    stockroomId: null,
  });

  assert.throws(
    () => service.validateMovementEquipmentEligibility("handover", [equipment]),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 409);

      return true;
    },
  );
});

// ============================================================
// VALIDAREA LOTURILOR MIXTE
// ============================================================

test("Permite returul simultan al echipamentelor mobile și fixe", () => {
  const service = createService();

  const equipment = [
    createMobileAssignedEquipment({ id: "CIT0001" }),
    createFixedAssignedEquipment({ id: "CIT0002" }),
    createLegacyAssignedEquipment({ id: "CIT0003" }),
  ];

  assert.doesNotThrow(() =>
    service.validateMovementEquipmentEligibility("return", equipment),
  );
});

test("Respinge transferul între angajați dacă lotul conține un echipament fix", () => {
  const service = createService();

  const equipment = [
    createMobileAssignedEquipment({ id: "CIT0001" }),
    createFixedAssignedEquipment({ id: "CIT0002" }),
    createMobileAssignedEquipment({ id: "CIT0003" }),
  ];

  assert.throws(
    () =>
      service.validateMovementEquipmentEligibility(
        "employeeTransfer",
        equipment,
      ),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 409);
      assert.equal(error.field, "items.1.equipmentId");
      assert.match(error.message, /CIT0002/);

      return true;
    },
  );
});

test("Respinge predarea dacă un singur echipament este defect", () => {
  const service = createService();

  const equipment = [
    createEquipment({ id: "CIT0001" }),
    createEquipment({ id: "CIT0002" }),
    createDefectiveEquipment({ id: "CIT0003" }),
  ];

  assert.throws(
    () => service.validateMovementEquipmentEligibility("handover", equipment),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 409);
      assert.equal(error.field, "items.2.equipmentId");

      return true;
    },
  );
});

// ============================================================
// IDENTIFICAREA ȘI VALIDAREA COMBINATĂ
// ============================================================

test("Identifică și validează echipamentele eligibile pentru predare", async () => {
  const equipment = [
    createEquipment({ id: "CIT0001" }),
    createEquipment({ id: "CIT0002" }),
  ];

  const service = createService({ equipment });
  const session = createActiveSession();

  const result = await service.resolveEligibleMovementEquipment(
    "handover",
    [
      createMovementInputItem({
        equipmentId: "CIT0002",
      }),
      createMovementInputItem({
        equipmentId: "CIT0001",
      }),
    ],
    session,
  );

  // Păstrăm ordinea echipamentelor din formular.
  assert.equal(result.length, 2);
  assert.equal(result[0].id, "CIT0002");
  assert.equal(result[1].id, "CIT0001");

  // Folosim o singură interogare și aceeași sesiune.
  assert.equal(service.calls.assets.length, 1);
  assert.equal(service.calls.assets[0].session, session);
});

test("Respinge documentul dacă echipamentul citit nu mai este eligibil", async () => {
  const service = createService({
    equipment: [
      createEquipment({ id: "CIT0001" }),
      createScrappedEquipment({ id: "CIT0002" }),
    ],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveEligibleMovementEquipment(
        "handover",
        [
          createMovementInputItem({
            equipmentId: "CIT0001",
          }),
          createMovementInputItem({
            equipmentId: "CIT0002",
          }),
        ],
        createActiveSession(),
      ),
    409,
    "items.1.equipmentId",
  );
});

test("Păstrează eroarea 404 pentru echipamente inexistente", async () => {
  const service = createService({
    equipment: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveEligibleMovementEquipment(
        "handover",
        [
          createMovementInputItem({
            equipmentId: "CIT9999",
          }),
        ],
        createActiveSession(),
      ),
    404,
    "items.0.equipmentId",
  );
});

// ============================================================
// VALIDAREA PROVENIENȚEI ECHIPAMENTELOR
// ============================================================

// Construim datele relevante pentru verificarea sursei.
// Destinația este validată separat de serviciul participanților.
function createSourceMovement(type, source, equipmentIds) {
  return {
    type,
    source,

    items: equipmentIds.map((equipmentId) => {
      if (type === "return") {
        return createReturnInputItem({ equipmentId });
      }

      if (type === "handover") {
        return createMovementInputItem({
          equipmentId,
          assignmentMode: "mobile",
        });
      }

      return createMovementInputItem({ equipmentId });
    }),
  };
}

// Verificăm erorile generate de validarea provenienței.
function expectSourceError(service, movement, equipment, field) {
  assert.throws(
    () => service.validateMovementEquipmentSource(movement, equipment),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 409);
      assert.equal(error.field, field);

      return true;
    },
  );
}

// ============================================================
// GESTIUNEA SURSĂ
// ============================================================

for (const type of ["stockroomTransfer"]) {
  test(`${type} acceptă gestiunea sursă corectă`, () => {
    const service = createService();

    const item = createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    });

    const movement = createSourceMovement(type, { stockroomId: "G001" }, [
      item.id,
    ]);

    assert.doesNotThrow(() =>
      service.validateMovementEquipmentSource(movement, [item]),
    );
  });

  test(`${type} respinge o gestiune sursă diferită`, () => {
    const service = createService();

    const item = createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    });

    const movement = createSourceMovement(type, { stockroomId: "G002" }, [
      item.id,
    ]);

    expectSourceError(service, movement, [item], "items.0.equipmentId");
  });

  test(`${type} respinge echipamentul fără gestiune`, () => {
    const service = createService();

    const item = createEquipment({
      stockroomId: null,
    });

    const movement = createSourceMovement(type, { stockroomId: "G001" }, [
      item.id,
    ]);

    expectSourceError(service, movement, [item], "items.0.equipmentId");
  });
}

// ============================================================
// RESPONSABILUL ȘI PROIECTUL SURSĂ
// ============================================================

const employeeSourceTypes = [
  "return",
  "employeeTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
];

for (const type of employeeSourceTypes) {
  const source = {
    employeeId: "E0001",
    projectId: "PJ001",

    ...(type === "locationTransfer" && {
      locationId: "L001",
    }),
  };

  test(`${type} acceptă responsabilul și proiectul corect`, () => {
    const service = createService();

    const item = createMobileAssignedEquipment({
      custodianId: "E0001",
      projectId: "PJ001",
      locationId: "L001",
    });

    const movement = createSourceMovement(type, source, [item.id]);

    assert.doesNotThrow(() =>
      service.validateMovementEquipmentSource(movement, [item]),
    );
  });

  // Simulăm situațiile în care sursa nu mai corespunde
  // informațiilor existente în inventar.
  const invalidSources = [
    {
      label: "alt responsabil",
      overrides: { custodianId: "E0002" },
    },
    {
      label: "responsabil lipsă",
      overrides: { custodianId: null },
    },
    {
      label: "responsabil fictiv",
      overrides: { custodianId: "E0000" },
    },
    {
      label: "alt proiect",
      overrides: { projectId: "PJ002" },
    },
    {
      label: "proiect lipsă",
      overrides: { projectId: null },
    },
  ];

  for (const { label, overrides } of invalidSources) {
    test(`${type} respinge echipamentul cu ${label}`, () => {
      const service = createService();

      const item = createMobileAssignedEquipment({
        custodianId: "E0001",
        projectId: "PJ001",
        locationId: "L001",
        ...overrides,
      });

      const movement = createSourceMovement(type, source, [item.id]);

      expectSourceError(service, movement, [item], "items.0.equipmentId");
    });
  }
}

// ============================================================
// LOCAȚIA SURSĂ
// ============================================================

for (const locationId of [null, undefined, "", "L002"]) {
  test(`Transferul respinge locația sursă ${JSON.stringify(locationId)}`, () => {
    const service = createService();

    const item = createFixedAssignedEquipment({
      custodianId: "E0001",
      projectId: "PJ001",
      locationId,
    });

    const movement = createSourceMovement(
      "locationTransfer",
      {
        employeeId: "E0001",
        projectId: "PJ001",
        locationId: "L001",
      },
      [item.id],
    );

    expectSourceError(service, movement, [item], "items.0.equipmentId");
  });
}

test("Permite mutarea unui echipament fix din locația corectă", () => {
  const service = createService();

  const item = createFixedAssignedEquipment({
    custodianId: "E0001",
    projectId: "PJ001",
    locationId: "L001",
  });

  const movement = createSourceMovement(
    "locationTransfer",
    {
      employeeId: "E0001",
      projectId: "PJ001",
      locationId: "L001",
    },
    [item.id],
  );

  assert.doesNotThrow(() =>
    service.validateMovementEquipmentSource(movement, [item]),
  );
});

// ============================================================
// COMPATIBILITATEA CU ECHIPAMENTELE ISTORICE
// ============================================================

test("Permite returul unui echipament istoric fără locație și departament", () => {
  const service = createService();

  const item = createLegacyAssignedEquipment({
    custodianId: "E0001",
    projectId: "PJ001",
    locationId: null,
    departmentId: null,
  });

  const movement = createSourceMovement(
    "return",
    {
      employeeId: "E0001",
      projectId: "PJ001",
    },
    [item.id],
  );

  assert.doesNotThrow(() =>
    service.validateMovementEquipmentSource(movement, [item]),
  );
});

// ============================================================
// INTEGRITATEA LISTEI DE ECHIPAMENTE
// ============================================================

test("Respinge lista goală la verificarea provenienței", () => {
  const service = createService();

  const movement = createSourceMovement(
    "handover",
    { employeeId: "E0001" },
    [],
  );

  expectSourceError(service, movement, [], "items");
});

test("Respinge diferențele dintre numărul articolelor și inventar", () => {
  const service = createService();

  const movement = createSourceMovement("handover", { employeeId: "E0001" }, [
    "CIT0001",
    "CIT0002",
  ]);

  const equipment = [
    createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    }),
  ];

  expectSourceError(service, movement, equipment, "items");
});

test("Respinge echipamentele în ordine incorectă la validarea directă", () => {
  const service = createService();

  const movement = createSourceMovement("handover", { employeeId: "E0001" }, [
    "CIT0001",
    "CIT0002",
  ]);

  const equipment = [
    createEquipment({
      id: "CIT0002",
      stockroomId: "G001",
    }),
    createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    }),
  ];

  expectSourceError(service, movement, equipment, "items.0.equipmentId");
});

// ============================================================
// VALIDAREA LOTURILOR MIXTE
// ============================================================

test("Permite predarea echipamentelor din gestiuni diferite", () => {
  const service = createService();

  const equipment = [
    createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    }),
    createEquipment({
      id: "CIT0002",
      stockroomId: "G002",
    }),
    createEquipment({
      id: "CIT0003",
      stockroomId: "G001",
    }),
  ];

  const movement = createSourceMovement(
    "handover",
    { employeeId: "E0001" },
    equipment.map((item) => item.id),
  );

  // Predarea permite echipamente din gestiuni diferite.
  // Autorizarea acestora este verificată separat.
  assert.doesNotThrow(() =>
    service.validateMovementEquipmentSource(movement, equipment),
  );
});

test("Respinge returul echipamentelor de la responsabili diferiți", () => {
  const service = createService();

  const equipment = [
    createMobileAssignedEquipment({
      id: "CIT0001",
      custodianId: "E0001",
      projectId: "PJ001",
    }),
    createFixedAssignedEquipment({
      id: "CIT0002",
      custodianId: "E0002",
      projectId: "PJ001",
    }),
  ];

  const movement = createSourceMovement(
    "return",
    {
      employeeId: "E0001",
      projectId: "PJ001",
    },
    equipment.map((item) => item.id),
  );

  expectSourceError(service, movement, equipment, "items.1.equipmentId");
});

// ============================================================
// FLUXUL COMPLET DE IDENTIFICARE ȘI VALIDARE
// ============================================================

test("Identifică și validează echipamentele printr-o singură interogare", async () => {
  const equipment = [
    createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    }),
    createEquipment({
      id: "CIT0002",
      stockroomId: "G001",
    }),
  ];

  const service = createService({ equipment });
  const session = createActiveSession();

  const movement = createSourceMovement("handover", { employeeId: "E0001" }, [
    "CIT0002",
    "CIT0001",
  ]);

  const result = await service.resolveValidatedMovementEquipment(
    movement,
    session,
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].id, "CIT0002");
  assert.equal(result[1].id, "CIT0001");

  assert.equal(service.calls.assets.length, 1);
  assert.equal(service.calls.assets[0].session, session);
});

test("Permite predarea unui echipament cu gestiune proprie", async () => {
  const service = createService({
    equipment: [
      createEquipment({
        id: "CIT0001",
        stockroomId: "G002",
      }),
    ],
  });

  const movement = createSourceMovement("handover", { employeeId: "E0001" }, [
    "CIT0001",
  ]);

  await assert.doesNotReject(() =>
    service.resolveValidatedMovementEquipment(movement, createActiveSession()),
  );
});

test("Respinge predarea dacă un echipament nu are gestiune", () => {
  const service = createService();

  const equipment = [
    createEquipment({
      id: "CIT0001",
      stockroomId: "G001",
    }),
    createEquipment({
      id: "CIT0002",
      stockroomId: null,
    }),
  ];

  const movement = createSourceMovement(
    "handover",
    { employeeId: "E0001" },
    equipment.map((item) => item.id),
  );

  expectSourceError(service, movement, equipment, "items.1.equipmentId");
});

// ============================================================
// SCHIMBAREA RESPONSABILULUI — ELIGIBILITATE ȘI PROVENIENȚĂ
// ============================================================

// Construim datele relevante pentru verificarea echipamentelor.
function createResponsibilityMovement(equipmentIds) {
  return {
    ...createSourceMovement(
      "responsibilityTransfer",
      {
        employeeId: "E0001",
        projectId: "PJ001",
      },
      equipmentIds,
    ),

    destination: {
      employeeId: "E0002",
    },
  };
}

// Verificăm schimbarea responsabilului pentru un echipament fix.
test("SR permite schimbarea responsabilului unui echipament fix", async () => {
  const item = createFixedAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0001",
    projectId: "PJ001",
  });

  const service = createService({
    equipment: [item],
  });

  const result = await service.resolveValidatedMovementEquipment(
    createResponsibilityMovement([item.id]),
    createActiveSession(),
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].assignmentMode, "fixed");
  assert.equal(result[0].custodianId, "E0001");
});

// Echipamentele mobile trebuie transferate prin operațiunea TA.
test("SR respinge un echipament cu alocare mobilă", async () => {
  const item = createMobileAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0001",
    projectId: "PJ001",
  });

  const service = createService({
    equipment: [item],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        createResponsibilityMovement([item.id]),
        createActiveSession(),
      ),
    409,
    "items.0.equipmentId",
  );
});

// Echipamentele istorice trebuie clasificate înaintea operațiunii.
test("SR respinge echipamentele fără mod de alocare", async () => {
  const item = createLegacyAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0001",
    projectId: "PJ001",
  });

  const service = createService({
    equipment: [item],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        createResponsibilityMovement([item.id]),
        createActiveSession(),
      ),
    409,
    "items.0.equipmentId",
  );
});

// Verificăm responsabilul real din inventar.
test("SR respinge echipamentul aflat la alt responsabil", async () => {
  const item = createFixedAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0099",
    projectId: "PJ001",
  });

  const service = createService({
    equipment: [item],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        createResponsibilityMovement([item.id]),
        createActiveSession(),
      ),
    409,
    "items.0.equipmentId",
  );
});

// Verificăm proiectul real din inventar.
test("SR respinge echipamentul aflat pe alt proiect", async () => {
  const item = createFixedAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0001",
    projectId: "PJ999",
  });

  const service = createService({
    equipment: [item],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        createResponsibilityMovement([item.id]),
        createActiveSession(),
      ),
    409,
    "items.0.equipmentId",
  );
});

// Permitem schimbarea responsabilului pentru un lot de echipamente fixe.
test("SR permite un lot de echipamente fixe cu aceeași proveniență", async () => {
  const equipment = Array.from({ length: 10 }, (_, index) =>
    createFixedAssignedEquipment({
      id: `CIT${index + 1}`,
      custodianId: "E0001",
      projectId: "PJ001",
      departmentId: "D001",
      locationId: "L001",
    }),
  );

  const service = createService({ equipment });

  const session = createActiveSession();

  const movement = createResponsibilityMovement(
    equipment.map((item) => item.id),
  );

  const result = await service.resolveValidatedMovementEquipment(
    movement,
    session,
  );

  assert.equal(result.length, 10);

  // Întregul lot trebuie identificat printr-o singură interogare.
  assert.equal(service.calls.assets.length, 1);
  assert.equal(service.calls.assets[0].session, session);

  for (const item of result) {
    assert.equal(item.assignmentMode, "fixed");
    assert.equal(item.custodianId, "E0001");
    assert.equal(item.projectId, "PJ001");
    assert.equal(item.departmentId, "D001");
    assert.equal(item.locationId, "L001");
  }
});

// Un singur echipament mobil trebuie să blocheze întregul document.
test("SR respinge lotul mixt de echipamente fixe și mobile", async () => {
  const equipment = [
    createFixedAssignedEquipment({
      id: "CIT0001",
      custodianId: "E0001",
      projectId: "PJ001",
    }),

    createMobileAssignedEquipment({
      id: "CIT0002",
      custodianId: "E0001",
      projectId: "PJ001",
    }),

    createFixedAssignedEquipment({
      id: "CIT0003",
      custodianId: "E0001",
      projectId: "PJ001",
    }),
  ];

  const service = createService({ equipment });

  const movement = createResponsibilityMovement(
    equipment.map((item) => item.id),
  );

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        movement,
        createActiveSession(),
      ),
    409,
    "items.1.equipmentId",
  );
});

// ============================================================
// SCHIMBAREA RESPONSABILULUI — CONTEXT ORGANIZAȚIONAL
// ============================================================

// Generăm un echipament fix cu un context organizațional comun.
function createContextEquipment(id, overrides = {}) {
  return createFixedAssignedEquipment({
    id,
    custodianId: "E0001",
    projectId: "PJ001",
    departmentId: "D001",
    locationId: "L001",
    ...overrides,
  });
}

// Verificăm acceptarea unui singur echipament.
test("SR acceptă un singur echipament fix", () => {
  const service = createService();

  assert.doesNotThrow(() =>
    service.validateResponsibilityTransferContext([
      createContextEquipment("CIT0001"),
    ]),
  );
});

// Verificăm contextul organizațional comun.
test("SR acceptă echipamente din același departament și aceeași locație", () => {
  const service = createService();

  assert.doesNotThrow(() =>
    service.validateResponsibilityTransferContext([
      createContextEquipment("CIT0001"),
      createContextEquipment("CIT0002"),
      createContextEquipment("CIT0003"),
    ]),
  );
});

// Verificăm selecția goală.
test("SR respinge validarea unui context fără echipamente", () => {
  const service = createService();

  assert.throws(
    () => service.validateResponsibilityTransferContext([]),
    (error) => {
      assert.ok(error instanceof service.MovementError);
      assert.equal(error.status, 400);
      assert.equal(error.field, "items");

      return true;
    },
  );
});

// Situațiile incompatibile cu un document comun.
const invalidResponsibilityContexts = [
  {
    label: "departamente diferite",
    overrides: { departmentId: "D002" },
  },
  {
    label: "locații diferite",
    overrides: { locationId: "L002" },
  },
  {
    label: "departament lipsă",
    overrides: { departmentId: null },
  },
  {
    label: "locație lipsă",
    overrides: { locationId: null },
  },
  {
    label: "departament nedefinit",
    overrides: { departmentId: undefined },
  },
  {
    label: "locație nedefinită",
    overrides: { locationId: undefined },
  },
  {
    label: "departament și locație diferite",
    overrides: {
      departmentId: "D999",
      locationId: "L999",
    },
  },
];

for (const { label, overrides } of invalidResponsibilityContexts) {
  test(`SR respinge un lot cu ${label}`, () => {
    const service = createService();

    const equipment = [
      createContextEquipment("CIT0001"),
      createContextEquipment("CIT0002", overrides),
      createContextEquipment("CIT0003"),
    ];

    assert.throws(
      () => service.validateResponsibilityTransferContext(equipment),
      (error) => {
        assert.ok(error instanceof service.MovementError);
        assert.equal(error.status, 409);
        assert.equal(error.field, "items.1.equipmentId");
        assert.match(error.message, /CIT0002/);

        return true;
      },
    );
  });
}

// Echipamentele istorice pot avea un context incomplet comun.
test("SR acceptă echipamente istorice fără departament și locație", () => {
  const service = createService();

  assert.doesNotThrow(() =>
    service.validateResponsibilityTransferContext([
      createContextEquipment("CIT0001", {
        departmentId: null,
        locationId: null,
      }),

      createContextEquipment("CIT0002", {
        departmentId: undefined,
        locationId: undefined,
      }),
    ]),
  );
});

// Verificăm integrarea în fluxul complet al serviciului.
test("SR blochează documentul dacă locațiile diferă în inventar", async () => {
  const equipment = [
    createContextEquipment("CIT0001"),

    createContextEquipment("CIT0002", {
      locationId: "L002",
    }),
  ];

  const service = createService({ equipment });

  const movement = createResponsibilityMovement(["CIT0001", "CIT0002"]);

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        movement,
        createActiveSession(),
      ),
    409,
    "items.1.equipmentId",
  );

  assert.equal(service.calls.assets.length, 1);
});

test("SR blochează documentul dacă departamentele diferă în inventar", async () => {
  const equipment = [
    createContextEquipment("CIT0001"),

    createContextEquipment("CIT0002", {
      departmentId: "D002",
    }),
  ];

  const service = createService({ equipment });

  const movement = createResponsibilityMovement(["CIT0001", "CIT0002"]);

  await expectMovementError(
    service,
    () =>
      service.resolveValidatedMovementEquipment(
        movement,
        createActiveSession(),
      ),
    409,
    "items.1.equipmentId",
  );
});
