import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementValidators } from "../helpers/loadMovementValidators.mjs";

const { MovementError, validateMovementPayload } = loadMovementValidators();

// ============================================================
// DATE SINTETICE PENTRU TESTARE
// ============================================================

// Generăm un echipament valid.
function createItem(overrides = {}) {
  return {
    equipmentId: "CIT0001",
    condition: "Bun",
    notes: "Observație echipament",
    ...overrides,
  };
}

// Generăm participanții necesari fiecărui tip de mișcare.
const movementCases = [
  {
    type: "handover",
    source: {
      stockroomId: "STK001",
    },
    destination: {
      employeeId: "EMP001",
      projectId: "PRJ001",
      departmentId: "DEP001",
      locationId: "LOC001",
    },
  },
  {
    type: "return",
    source: {
      employeeId: "EMP001",
      projectId: "PRJ001",
    },
    destination: {
      stockroomId: "STK001",
    },
  },
  {
    type: "employeeTransfer",
    source: {
      employeeId: "EMP001",
      projectId: "PRJ001",
    },
    destination: {
      employeeId: "EMP002",
      projectId: "PRJ002",
      departmentId: "DEP002",
      locationId: "LOC002",
    },
  },
  {
    type: "stockroomTransfer",
    source: {
      stockroomId: "STK001",
    },
    destination: {
      stockroomId: "STK002",
    },
  },
  {
    type: "locationTransfer",
    source: {
      employeeId: "EMP001",
      projectId: "PRJ001",
      locationId: "LOC001",
    },
    destination: {
      locationId: "LOC002",
    },
  },
  {
    type: "projectTransfer",
    source: {
      employeeId: "EMP001",
      projectId: "PRJ001",
    },
    destination: {
      projectId: "PRJ002",
    },
  },
];

// Construim o cerere completă pentru tipul de mișcare solicitat.
function createPayload(type = "handover", overrides = {}) {
  const movement = movementCases.find((entry) => entry.type === type);

  if (!movement) {
    throw new Error("Tip de mișcare necunoscut în datele de test.");
  }

  return {
    type,
    source: { ...movement.source },
    destination: { ...movement.destination },

    items: [
      type === "return"
        ? createItem({ returnStatus: "Disponibil" })
        : createItem(),
    ],

    notes: "Observație generală",
    ...overrides,
  };
}

// Verificăm clasa erorii, codul HTTP și câmpul afectat.
function expectMovementError(callback, field) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, 400);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// VALIDAREA CELOR ȘASE TIPURI DE MIȘCARE
// ============================================================

for (const { type } of movementCases) {
  test(`Acceptă o cerere completă pentru ${type}`, () => {
    const payload = createPayload(type);

    const result = validateMovementPayload(payload);

    assert.deepEqual(structuredClone(result), payload);
  });

  test(`Respinge lista goală de echipamente pentru ${type}`, () => {
    const payload = createPayload(type, {
      items: [],
    });

    expectMovementError(() => validateMovementPayload(payload), "items");
  });

  test(`Respinge lipsa sursei pentru ${type}`, () => {
    const payload = createPayload(type, {
      source: undefined,
    });

    expectMovementError(() => validateMovementPayload(payload), "source");
  });

  test(`Respinge lipsa destinației pentru ${type}`, () => {
    const payload = createPayload(type, {
      destination: undefined,
    });

    expectMovementError(() => validateMovementPayload(payload), "destination");
  });
}

// ============================================================
// VALIDAREA STRUCTURII GENERALE
// ============================================================

test("Respinge cererile cu structură invalidă", () => {
  for (const payload of [null, undefined, [], 123, "text", true]) {
    expectMovementError(() => validateMovementPayload(payload), undefined);
  }
});

test("Respinge un obiect gol", () => {
  expectMovementError(() => validateMovementPayload({}), "type");
});

test("Respinge tipurile de mișcare invalide", () => {
  const invalidTypes = [
    "",
    "unknown",
    "HANDOVER",
    "transfer",
    null,
    undefined,
    123,
    "__proto__",
    "constructor",
  ];

  for (const type of invalidTypes) {
    const payload = createPayload("handover", { type });

    expectMovementError(() => validateMovementPayload(payload), "type");
  }
});

// ============================================================
// VALIDAREA OBSERVAȚIILOR GENERALE
// ============================================================

test("Permite lipsa observațiilor generale", () => {
  const payload = createPayload("handover", {
    notes: undefined,
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.notes, undefined);
});

test("Normalizează observațiile generale", () => {
  const payload = createPayload("handover", {
    notes: "   Observație generală   ",
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.notes, "Observație generală");
});

test("Transformă observațiile goale în undefined", () => {
  const payload = createPayload("handover", {
    notes: "   ",
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.notes, undefined);
});

test("Respinge observațiile generale care nu sunt text", () => {
  for (const notes of [null, 123, true, [], {}]) {
    const payload = createPayload("handover", { notes });

    expectMovementError(() => validateMovementPayload(payload), "notes");
  }
});

// ============================================================
// VALIDAREA ECHIPAMENTELOR
// ============================================================

test("Acceptă mai multe categorii de echipamente", () => {
  const payload = createPayload("handover", {
    items: [
      createItem({ equipmentId: "CIT0001" }),
      createItem({ equipmentId: "CTB0001" }),
      createItem({ equipmentId: "CTM0001" }),
    ],
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.items.length, 3);
});

test("Respinge echipamentele duplicate", () => {
  const payload = createPayload("handover", {
    items: [createItem(), createItem()],
  });

  expectMovementError(
    () => validateMovementPayload(payload),
    "items.1.equipmentId",
  );
});

test("Respinge echipamentele cu prefix necunoscut", () => {
  const payload = createPayload("handover", {
    items: [createItem({ equipmentId: "XXX0001" })],
  });

  expectMovementError(
    () => validateMovementPayload(payload),
    "items.0.equipmentId",
  );
});

// ============================================================
// VALIDAREA RETURURILOR
// ============================================================

test("Acceptă returul unui echipament defect cu explicație", () => {
  const payload = createPayload("return", {
    items: [
      createItem({
        returnStatus: "Defect",
        defectReason: "Ecran deteriorat",
      }),
    ],
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.items[0].returnStatus, "Defect");
  assert.equal(result.items[0].defectReason, "Ecran deteriorat");
});

test("Respinge returul unui echipament defect fără explicație", () => {
  const payload = createPayload("return", {
    items: [
      createItem({
        returnStatus: "Defect",
      }),
    ],
  });

  expectMovementError(
    () => validateMovementPayload(payload),
    "items.0.defectReason",
  );
});

test("Acceptă un retur cu echipamente disponibile și defecte", () => {
  const payload = createPayload("return", {
    items: [
      createItem({
        equipmentId: "CIT0001",
        returnStatus: "Disponibil",
      }),

      createItem({
        equipmentId: "CTB0001",
        returnStatus: "Defect",
        defectReason: "Ecran deteriorat",
      }),
    ],
  });

  const result = validateMovementPayload(payload);

  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].returnStatus, "Disponibil");
  assert.equal(result.items[1].returnStatus, "Defect");
});

// ============================================================
// PROTECȚIA PROPRIETĂȚILOR GENERATE PE SERVER
// ============================================================

test("Exclude proprietățile rezervate serverului", () => {
  const payload = createPayload("handover", {
    _id: "TEST-ID",
    id: "P9999",
    operationId: "TEST-OPERATION",
    createdBy: "USR999",
    createdByName: "Utilizator test",
    updatedBy: "USR999",
    date: "2020-01-01",
    createdAt: "2020-01-01",
    updatedAt: "2020-01-01",
    unauthorizedField: true,
  });

  const result = validateMovementPayload(payload);

  assert.deepEqual(Object.keys(result).sort(), [
    "destination",
    "items",
    "notes",
    "source",
    "type",
  ]);
});

test("Exclude informațiile suplimentare ale gestiunii", () => {
  const payload = createPayload("handover", {
    source: {
      stockroomId: "STK001",
      managerId: "EMP999",
      locationId: "LOC999",
      departmentId: "DEP999",
      snapshot: {},
    },
  });

  const result = validateMovementPayload(payload);

  assert.deepEqual({ ...result.source }, { stockroomId: "STK001" });
});

test("Exclude snapshot-ul și statusul echipamentului trimise de client", () => {
  const payload = createPayload("handover", {
    items: [
      createItem({
        snapshot: {
          model: "Model modificat",
          series: "SERIE-TEST",
        },
        status: "Casat",
        stockroomId: "STK999",
      }),
    ],
  });

  const result = validateMovementPayload(payload);

  assert.equal(Object.hasOwn(result.items[0], "snapshot"), false);
  assert.equal(Object.hasOwn(result.items[0], "status"), false);
  assert.equal(Object.hasOwn(result.items[0], "stockroomId"), false);
});

test("Validarea nu modifică cererea originală", () => {
  const payload = createPayload("handover", {
    notes: "   Observație generală   ",
    items: [
      createItem({
        equipmentId: "  CIT0001  ",
      }),
    ],
  });

  const original = structuredClone(payload);

  validateMovementPayload(payload);

  assert.deepEqual(payload, original);
});
