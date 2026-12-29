import test from "node:test";
import assert from "node:assert/strict";
import { testEquipmentBulkLimits } from "../helpers/testEquipmentBulkLimits.mjs";
import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm limitele reale ale operațiunilor în masă.
const equipmentBulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

// Simulăm eroarea de business fără încărcarea serviciilor MongoDB.
class StockError extends Error {}

// Încărcăm configurația reală a echipamentelor.
const categories = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

const equipmentTypes = loadModule(
  "src/features/equipment/constants/equipmentTypes.ts",
  {
    "@/features/equipment/constants/equipmentCategorys": categories,
  },
);

// Încărcăm validatorul în context izolat.
const { validateAssignStockroom } = loadModule(
  "src/features/equipment/server/validators/validateAssignStockroom.ts",
  {
    "@/features/equipment/constants/equipmentTypes": equipmentTypes,

    "@/features/equipment/constants/equipmentBulk.constants":
      equipmentBulkConstants,

    "@/features/stockrooms/server/services/stockroomService": {
      StockError,
    },
  },
);

// Construim date sintetice valide pentru fiecare test.
function createPayload(overrides = {}) {
  return {
    equipmentIds: ["CIT0001"],
    stockroomId: "STOCKROOM-001",
    status: "Disponibil",
    reason: "Clasificare inițială",
    ...overrides,
  };
}

// ============================================================
// DATE VALIDE
// ============================================================

test("Acceptă preluarea unui singur echipament", () => {
  const result = validateAssignStockroom(createPayload());

  assert.equal(result.equipmentIds.length, 1);
  assert.equal(result.stockroomId, "STOCKROOM-001");
  assert.equal(result.status, "Disponibil");
});

test("Acceptă preluarea multiplă a echipamentelor", () => {
  const result = validateAssignStockroom(
    createPayload({
      equipmentIds: ["CIT0001", "CIT0002", "CIT0003"],
    }),
  );

  assert.equal(result.equipmentIds.length, 3);
});

test("Acceptă echipamente IT, tablete și telefoane", () => {
  const result = validateAssignStockroom(
    createPayload({
      equipmentIds: ["CIT0001", "CTB0001", "CTM0001"],
    }),
  );

  assert.equal(result.equipmentIds.length, 3);
});

test("Acceptă un lot de 200 de echipamente", () => {
  const equipmentIds = Array.from(
    { length: 200 },
    (_, index) => `CIT${String(index + 1).padStart(4, "0")}`,
  );

  const result = validateAssignStockroom(createPayload({ equipmentIds }));

  assert.equal(result.equipmentIds.length, 200);
});

test("Elimină spațiile inutile din identificatori și motiv", () => {
  const result = validateAssignStockroom(
    createPayload({
      equipmentIds: ["  CIT0001  "],
      stockroomId: "  STOCKROOM-001  ",
      reason: "  Clasificare inițială  ",
    }),
  );

  assert.equal(result.equipmentIds[0], "CIT0001");
  assert.equal(result.stockroomId, "STOCKROOM-001");
  assert.equal(result.reason, "Clasificare inițială");
});

// ============================================================
// STRUCTURA CERERII
// ============================================================

test("Respinge datele invalide", () => {
  const invalidInputs = [null, undefined, [], 123, "invalid", true];

  for (const input of invalidInputs) {
    assert.throws(() => validateAssignStockroom(input), StockError);
  }
});

test("Respinge câmpurile suplimentare", () => {
  assert.throws(
    () => validateAssignStockroom(createPayload({ updatedBy: "U9999" })),
    /câmpuri nepermise/,
  );
});

// ============================================================
// IDENTIFICATORII ECHIPAMENTELOR
// ============================================================

test("Respinge lista goală de echipamente", () => {
  assert.throws(
    () => validateAssignStockroom(createPayload({ equipmentIds: [] })),
    /cel puțin un echipament/,
  );
});

test("Respinge o listă care nu este array", () => {
  assert.throws(
    () => validateAssignStockroom(createPayload({ equipmentIds: "CIT0001" })),
    StockError,
  );
});

test("Respinge prefixele necunoscute", () => {
  assert.throws(
    () => validateAssignStockroom(createPayload({ equipmentIds: ["XYZ0001"] })),
    /Identificator de echipament invalid/,
  );
});

test("Respinge identificatorii cu format invalid", () => {
  const invalidIds = [
    "",
    "CIT",
    "CITABC",
    "CIT-001",
    "CIT12A",
    "12345",
    null,
    123,
  ];

  for (const id of invalidIds) {
    assert.throws(
      () => validateAssignStockroom(createPayload({ equipmentIds: [id] })),
      StockError,
    );
  }
});

test("Identifică poziția echipamentului invalid", () => {
  assert.throws(
    () =>
      validateAssignStockroom(
        createPayload({
          equipmentIds: ["CIT0001", "XYZ0002"],
        }),
      ),
    /poziția 2/,
  );
});

test("Respinge echipamentele duplicate", () => {
  assert.throws(
    () =>
      validateAssignStockroom(
        createPayload({
          equipmentIds: ["CIT0001", "CIT0001"],
        }),
      ),
    /duplicate/,
  );
});

test("Respinge duplicatele după normalizare", () => {
  assert.throws(
    () =>
      validateAssignStockroom(
        createPayload({
          equipmentIds: ["CIT0001", " CIT0001 "],
        }),
      ),
    /duplicate/,
  );
});

// ============================================================
// GESTIUNEA DESTINAȚIE
// ============================================================

test("Respinge gestiunea lipsă sau invalidă", () => {
  const invalidValues = ["", "   ", null, undefined, 123];

  for (const stockroomId of invalidValues) {
    assert.throws(
      () => validateAssignStockroom(createPayload({ stockroomId })),
      /Selectează o gestiune/,
    );
  }
});

test("Respinge identificatorii de gestiune prea lungi", () => {
  assert.throws(
    () =>
      validateAssignStockroom(createPayload({ stockroomId: "A".repeat(121) })),
    /Identificatorul gestiunii este invalid/,
  );
});

// ============================================================
// STATUSUL ECHIPAMENTELOR
// ============================================================

test("Respinge statusurile nepermise la preluare", () => {
  const invalidStatuses = [
    "Atribuit",
    "Defect",
    "În service",
    "De casat",
    "Casat",
    "Neclasificat",
    "",
    null,
    undefined,
  ];

  for (const status of invalidStatuses) {
    assert.throws(
      () => validateAssignStockroom(createPayload({ status })),
      /Statusul selectat nu este permis/,
    );
  }
});

// ============================================================
// MOTIVUL OPERAȚIUNII
// ============================================================

test("Respinge motivul lipsă sau gol", () => {
  const invalidReasons = ["", "   ", null, undefined, 123];

  for (const reason of invalidReasons) {
    assert.throws(
      () => validateAssignStockroom(createPayload({ reason })),
      /Motivul operațiunii este obligatoriu/,
    );
  }
});

test("Acceptă un motiv de exact 500 de caractere", () => {
  const result = validateAssignStockroom(
    createPayload({ reason: "A".repeat(500) }),
  );

  assert.equal(result.reason.length, 500);
});

test("Respinge un motiv de peste 500 de caractere", () => {
  assert.throws(
    () => validateAssignStockroom(createPayload({ reason: "A".repeat(501) })),
    /500 de caractere/,
  );
});

// ============================================================
// LIMITELE PRELUĂRII ÎN GESTIUNE
// ============================================================

testEquipmentBulkLimits({
  operation: "Preluarea în gestiune",
  validate: validateAssignStockroom,
  createPayload,
  limit: equipmentBulkConstants.EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  ErrorType: StockError,
});
