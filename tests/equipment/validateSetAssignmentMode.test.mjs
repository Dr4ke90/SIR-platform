import test from "node:test";
import assert from "node:assert/strict";
import { loadModule } from "../helpers/loadModule.mjs";

import { testEquipmentBulkLimits } from "../helpers/testEquipmentBulkLimits.mjs";

// Încărcăm limitele reale ale operațiunilor în masă.
const equipmentBulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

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
const { validateSetAssignmentMode } = loadModule(
  "src/features/equipment/server/validators/validateSetAssignmentMode.ts",
  {
    "@/features/equipment/constants/equipmentTypes": equipmentTypes,

    "@/features/equipment/constants/equipmentBulk.constants":
      equipmentBulkConstants,
  },
);

// Construim date sintetice valide pentru fiecare test.
function createPayload(overrides = {}) {
  return {
    equipmentIds: ["CIT00001"],
    assignmentMode: "mobile",
    reason: "Clasificare inițială",
    ...overrides,
  };
}

// --------------------------------------------------
// Date valide
// --------------------------------------------------

test("Acceptă alocarea mobilă", () => {
  const result = validateSetAssignmentMode(createPayload());

  assert.equal(result.assignmentMode, "mobile");
});

test("Acceptă alocarea fixă", () => {
  const result = validateSetAssignmentMode(
    createPayload({ assignmentMode: "fixed" }),
  );

  assert.equal(result.assignmentMode, "fixed");
});

test("Acceptă echipamente din categorii diferite", () => {
  const equipmentIds = ["CIT00001", "CTB00001", "CTM00001"];

  const result = validateSetAssignmentMode(createPayload({ equipmentIds }));

  assert.deepEqual(Array.from(result.equipmentIds), equipmentIds);
});

test("Elimină spațiile exterioare din identificatori și motiv", () => {
  const result = validateSetAssignmentMode(
    createPayload({
      equipmentIds: ["  CIT00001  "],
      reason: "  Clasificare inițială  ",
    }),
  );

  assert.equal(result.equipmentIds[0], "CIT00001");
  assert.equal(result.reason, "Clasificare inițială");
});

test("Acceptă un motiv de exact 500 de caractere", () => {
  const result = validateSetAssignmentMode(
    createPayload({ reason: "a".repeat(500) }),
  );

  assert.equal(result.reason.length, 500);
});

test("Acceptă o selecție de 500 de echipamente distincte", () => {
  const equipmentIds = Array.from(
    { length: 500 },
    (_, index) => `CIT${index + 1}`,
  );

  const result = validateSetAssignmentMode(createPayload({ equipmentIds }));

  assert.equal(result.equipmentIds.length, 500);
});

// --------------------------------------------------
// Structura cererii
// --------------------------------------------------

for (const input of [null, undefined, true, 123, "text", []]) {
  test(`Respinge cererea invalidă ${JSON.stringify(input)}`, () => {
    assert.throws(() => validateSetAssignmentMode(input), RangeError);
  });
}

test("Respinge obiectul fără proprietăți", () => {
  assert.throws(
    () => validateSetAssignmentMode({}),
    /Selectează cel puțin un echipament/,
  );
});

// --------------------------------------------------
// Identificatorii echipamentelor
// --------------------------------------------------

for (const equipmentIds of [null, undefined, [], "CIT00001", 123]) {
  test(`Respinge lista invalidă ${JSON.stringify(equipmentIds)}`, () => {
    assert.throws(
      () => validateSetAssignmentMode(createPayload({ equipmentIds })),
      /Selectează cel puțin un echipament/,
    );
  });
}

for (const id of [
  "",
  "   ",
  "CIT",
  "CTB",
  "CTM",
  "XYZ00001",
  "CITABC",
  "CIT-001",
  "CIT 001",
  "cit00001",
  null,
  123,
  {},
]) {
  test(`Respinge identificatorul invalid ${JSON.stringify(id)}`, () => {
    assert.throws(
      () => validateSetAssignmentMode(createPayload({ equipmentIds: [id] })),
      /Identificator de echipament invalid/,
    );
  });
}

test("Respinge identificatorii duplicați", () => {
  assert.throws(
    () =>
      validateSetAssignmentMode(
        createPayload({
          equipmentIds: ["CIT00001", "CIT00001"],
        }),
      ),
    /echipamente duplicate/,
  );
});

test("Detectează duplicatele după normalizare", () => {
  assert.throws(
    () =>
      validateSetAssignmentMode(
        createPayload({
          equipmentIds: ["CIT00001", "  CIT00001  "],
        }),
      ),
    /echipamente duplicate/,
  );
});

// --------------------------------------------------
// Modul de alocare
// --------------------------------------------------

for (const assignmentMode of [
  "",
  "personal",
  "Mobile",
  "FIXED",
  "Mobilă",
  "Fixă",
  null,
  undefined,
  123,
  {},
]) {
  test(`Respinge modul invalid ${JSON.stringify(assignmentMode)}`, () => {
    assert.throws(
      () => validateSetAssignmentMode(createPayload({ assignmentMode })),
      /Mod de alocare invalid/,
    );
  });
}

// --------------------------------------------------
// Motivul operațiunii
// --------------------------------------------------

for (const reason of ["", "   ", null, undefined, 123, {}]) {
  test(`Respinge motivul invalid ${JSON.stringify(reason)}`, () => {
    assert.throws(
      () => validateSetAssignmentMode(createPayload({ reason })),
      /Motivul operațiunii este obligatoriu/,
    );
  });
}

test("Respinge motivul care depășește 500 de caractere", () => {
  assert.throws(
    () => validateSetAssignmentMode(createPayload({ reason: "a".repeat(501) })),
    /500 de caractere/,
  );
});

// --------------------------------------------------
// Protecția câmpurilor administrate de server
// --------------------------------------------------

for (const field of [
  "userId",
  "updatedBy",
  "updatedAt",
  "operationId",
  "stockStatus",
  "stockroomId",
  "custodianId",
  "projectId",
  "stockHistory",
  "logs",
]) {
  test(`Respinge câmpul suplimentar ${field}`, () => {
    assert.throws(
      () => validateSetAssignmentMode(createPayload({ [field]: "valoare" })),
      /câmpuri nepermise/,
    );
  });
}

// ============================================================
// LIMITELE STABILIRII MODULUI DE ALOCARE
// ============================================================

testEquipmentBulkLimits({
  operation: "Stabilirea modului de alocare",
  validate: validateSetAssignmentMode,
  createPayload,
  limit: equipmentBulkConstants.EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
  ErrorType: RangeError,
});
