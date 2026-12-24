import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm clasa reală de erori.
const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const { MovementError } = movementError;

// Încărcăm utilitarele comune de validare.
const validationHelpers = loadModule(
  "src/features/movements/server/validators/validationHelpers.ts",
  {
    "@/features/movements/server/errors/MovementError": movementError,
  },
);

// Încărcăm validatorul folosind o configurație simulată
// cu prefixele echipamentelor acceptate.
const { validateMovementItems } = loadModule(
  "src/features/movements/server/validators/validateMovementItems.ts",
  {
    "@/features/movements/server/errors/MovementError": movementError,
    "@/features/movements/server/validators/validationHelpers":
      validationHelpers,

    "@/features/equipment/constants/equipmentTypes": {
      EQUIPMENT_TYPES_CONFIG: [
        { prefix: "CIT" },
        { prefix: "CTB" },
        { prefix: "CTM" },
      ],
    },
  },
);

// Generăm un echipament valid pentru testele izolate.
function createItem(overrides = {}) {
  return {
    equipmentId: "CIT0001",
    condition: "Bun",
    notes: "Observație test",
    ...overrides,
  };
}

// Generăm un echipament valid pentru retur.
function createReturnItem(overrides = {}) {
  return createItem({
    returnStatus: "Disponibil",
    ...overrides,
  });
}

// Generăm un echipament valid pentru predare.
function createHandoverItem(overrides = {}) {
  return createItem({
    assignmentMode: "mobile",
    ...overrides,
  });
}

// Verificăm tipul erorii, codul HTTP și câmpul afectat.
function expectMovementError(callback, field) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, 400);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// VALIDAREA LISTEI DE ECHIPAMENTE
// ============================================================

test("Respinge o listă goală", () => {
  expectMovementError(() => validateMovementItems("handover", []), "items");
});

test("Respinge o listă cu structură invalidă", () => {
  for (const value of [null, undefined, {}, "text", 123]) {
    expectMovementError(
      () => validateMovementItems("handover", value),
      "items",
    );
  }
});

test("Respinge elementele care nu sunt obiecte", () => {
  for (const value of [null, undefined, [], "text", 123]) {
    expectMovementError(
      () => validateMovementItems("handover", [value]),
      "items.0",
    );
  }
});

test("Acceptă mai multe echipamente distincte", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({ equipmentId: "CIT0001" }),
    createHandoverItem({ equipmentId: "CTB0001" }),
    createHandoverItem({ equipmentId: "CTM0001" }),
  ]);

  assert.equal(result.length, 3);
});

test("Respinge echipamentele duplicate", () => {
  expectMovementError(
    () =>
      validateMovementItems("handover", [
        createHandoverItem(),
        createHandoverItem(),
      ]),
    "items.1.equipmentId",
  );
});

test("Detectează duplicatele după eliminarea spațiilor", () => {
  expectMovementError(
    () =>
      validateMovementItems("handover", [
        createHandoverItem(),
        createHandoverItem({
          equipmentId: "  CIT0001  ",
        }),
      ]),
    "items.1.equipmentId",
  );
});

// ============================================================
// VALIDAREA IDENTIFICATORILOR
// ============================================================

test("Acceptă prefixele CIT, CTB și CTM", () => {
  for (const prefix of ["CIT", "CTB", "CTM"]) {
    const result = validateMovementItems("handover", [
      createHandoverItem({
        equipmentId: `${prefix}0001`,
      }),
    ]);

    assert.equal(result[0].equipmentId, `${prefix}0001`);
  }
});

test("Respinge identificatorii lipsă sau invalizi", () => {
  for (const equipmentId of ["", "   ", null, undefined, 123]) {
    expectMovementError(
      () =>
        validateMovementItems("handover", [
          createHandoverItem({ equipmentId }),
        ]),
      "items.0.equipmentId",
    );
  }
});

test("Respinge prefixele necunoscute", () => {
  for (const equipmentId of ["XXX0001", "ABC001", "TEST123"]) {
    expectMovementError(
      () =>
        validateMovementItems("handover", [
          createHandoverItem({ equipmentId }),
        ]),
      "items.0.equipmentId",
    );
  }
});

test("Respinge identificatorii fără componentă numerică validă", () => {
  const invalidIds = [
    "CIT",
    "CTB",
    "CTM",
    "CITABC",
    "CIT-001",
    "CIT12A",
    "CTB1.5",
    "CTM 001",
  ];

  for (const equipmentId of invalidIds) {
    expectMovementError(
      () =>
        validateMovementItems("handover", [
          createHandoverItem({ equipmentId }),
        ]),
      "items.0.equipmentId",
    );
  }
});

test("Elimină spațiile din jurul identificatorului", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      equipmentId: "  CIT0001  ",
    }),
  ]);

  assert.equal(result[0].equipmentId, "CIT0001");
});

// ============================================================
// VALIDAREA STĂRII FIZICE ȘI A OBSERVAȚIILOR
// ============================================================

test("Respinge starea fizică lipsă sau invalidă", () => {
  for (const condition of ["", "   ", null, undefined, 123]) {
    expectMovementError(
      () =>
        validateMovementItems("handover", [createHandoverItem({ condition })]),
      "items.0.condition",
    );
  }
});

test("Normalizează starea fizică și observațiile", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      condition: "  Bun  ",
      notes: "  Observație test  ",
    }),
  ]);

  assert.equal(result[0].condition, "Bun");
  assert.equal(result[0].notes, "Observație test");
});

test("Permite lipsa observațiilor", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      notes: undefined,
    }),
  ]);

  assert.equal(result[0].notes, undefined);
});

test("Transformă observațiile goale în undefined", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      notes: "   ",
    }),
  ]);

  assert.equal(result[0].notes, undefined);
});

test("Respinge observațiile care nu sunt text", () => {
  for (const notes of [123, null, {}, [], true]) {
    expectMovementError(
      () => validateMovementItems("handover", [createHandoverItem({ notes })]),
      "items.0.notes",
    );
  }
});

// ============================================================
// VALIDAREA RETURURILOR
// ============================================================

test("Acceptă returul unui echipament disponibil", () => {
  const result = validateMovementItems("return", [createReturnItem()]);

  assert.equal(result[0].returnStatus, "Disponibil");
  assert.equal(result[0].defectReason, undefined);
});

test("Acceptă returul unui echipament defect cu explicație", () => {
  const result = validateMovementItems("return", [
    createReturnItem({
      returnStatus: "Defect",
      defectReason: "  Ecran deteriorat  ",
    }),
  ]);

  assert.equal(result[0].returnStatus, "Defect");
  assert.equal(result[0].defectReason, "Ecran deteriorat");
});

test("Respinge returul fără status valid", () => {
  const invalidStatuses = [
    "",
    undefined,
    null,
    "Atribuit",
    "În service",
    "Casat",
    "Neclasificat",
  ];

  for (const returnStatus of invalidStatuses) {
    expectMovementError(
      () =>
        validateMovementItems("return", [createReturnItem({ returnStatus })]),
      "items.0.returnStatus",
    );
  }
});

test("Respinge echipamentele defecte fără explicație", () => {
  for (const defectReason of ["", "   ", undefined, null, 123]) {
    expectMovementError(
      () =>
        validateMovementItems("return", [
          createReturnItem({
            returnStatus: "Defect",
            defectReason,
          }),
        ]),
      "items.0.defectReason",
    );
  }
});

test("Respinge motivul defectului pentru echipamente disponibile", () => {
  expectMovementError(
    () =>
      validateMovementItems("return", [
        createReturnItem({
          returnStatus: "Disponibil",
          defectReason: "Ecran deteriorat",
        }),
      ]),
    "items.0.defectReason",
  );
});

test("Acceptă un retur cu echipamente în stări diferite", () => {
  const result = validateMovementItems("return", [
    createReturnItem({
      equipmentId: "CIT0001",
      returnStatus: "Disponibil",
    }),

    createReturnItem({
      equipmentId: "CTB0001",
      returnStatus: "Defect",
      defectReason: "Ecran deteriorat",
    }),
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].returnStatus, "Disponibil");
  assert.equal(result[1].returnStatus, "Defect");
  assert.equal(result[1].defectReason, "Ecran deteriorat");
});

// ============================================================
// VALIDAREA CELORLALTE TIPURI DE MIȘCARE
// ============================================================

const nonReturnTypes = [
  "handover",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
];

for (const type of nonReturnTypes) {
  test(`Acceptă un echipament valid pentru ${type}`, () => {
    const item = type === "handover" ? createHandoverItem() : createItem();

    const result = validateMovementItems(type, [item]);

    assert.equal(result.length, 1);
    assert.equal(result[0].equipmentId, "CIT0001");
    assert.equal(result[0].returnStatus, undefined);
  });

  test(`Respinge statusul de retur pentru ${type}`, () => {
    const item =
      type === "handover"
        ? createHandoverItem({
            returnStatus: "Disponibil",
          })
        : createItem({
            returnStatus: "Disponibil",
          });

    expectMovementError(() => validateMovementItems(type, [item]), "items.0");
  });

  test(`Respinge motivul defectului pentru ${type}`, () => {
    const item =
      type === "handover"
        ? createHandoverItem({
            defectReason: "Defect test",
          })
        : createItem({
            defectReason: "Defect test",
          });

    expectMovementError(() => validateMovementItems(type, [item]), "items.0");
  });
}

// ============================================================
// PROTECȚIA DATELOR GENERATE PE SERVER
// ============================================================

test("Exclude snapshot-ul transmis de client", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      snapshot: {
        model: "Model modificat",
        series: "SERIE-TEST",
      },
    }),
  ]);

  assert.equal(Object.hasOwn(result[0], "snapshot"), false);
});

test("Exclude proprietățile suplimentare nepermise", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      createdBy: "USER-TEST",
      updatedBy: "USER-TEST",
      stockroomId: "STOCK-TEST",
      status: "Casat",
      unauthorizedField: true,
    }),
  ]);

  const keys = Object.keys(result[0]).sort();

  assert.deepEqual(keys, [
    "assignmentMode",
    "condition",
    "equipmentId",
    "notes",
  ]);
});

test("Validatorul nu modifică obiectul original", () => {
  const item = createHandoverItem({
    equipmentId: "  CIT0001  ",
    condition: "  Bun  ",
  });

  validateMovementItems("handover", [item]);

  assert.equal(item.equipmentId, "  CIT0001  ");
  assert.equal(item.condition, "  Bun  ");
});

// ============================================================
// MODUL DE ALOCARE LA PREDARE
// ============================================================

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Acceptă predarea cu alocare ${assignmentMode}`, () => {
    const result = validateMovementItems("handover", [
      createHandoverItem({ assignmentMode }),
    ]);

    assert.equal(result[0].assignmentMode, assignmentMode);
  });
}

// Respingem valorile lipsă sau neacceptate.
for (const assignmentMode of [
  undefined,
  null,
  "",
  "personal",
  "Mobile",
  "FIXED",
  "Mobilă",
  "Fixă",
  123,
  true,
  {},
  [],
]) {
  test(`Respinge alocarea invalidă ${JSON.stringify(assignmentMode)}`, () => {
    expectMovementError(
      () =>
        validateMovementItems("handover", [
          createHandoverItem({ assignmentMode }),
        ]),
      "items.0.assignmentMode",
    );
  });
}

// Același document poate conține alocări diferite.
test("Acceptă predarea mixtă cu alocare mobilă și fixă", () => {
  const result = validateMovementItems("handover", [
    createHandoverItem({
      equipmentId: "CIT0001",
      assignmentMode: "mobile",
    }),

    createHandoverItem({
      equipmentId: "CIT0002",
      assignmentMode: "fixed",
    }),
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].assignmentMode, "mobile");
  assert.equal(result[1].assignmentMode, "fixed");
});

// Fiecare articol trebuie să aibă alocarea proprie.
test("Respinge predarea dacă un singur articol nu are alocare", () => {
  expectMovementError(
    () =>
      validateMovementItems("handover", [
        createHandoverItem({
          equipmentId: "CIT0001",
        }),

        createItem({
          equipmentId: "CIT0002",
        }),
      ]),
    "items.1.assignmentMode",
  );
});

// ============================================================
// PROTECȚIA ALOCĂRII LA RETUR ȘI TRANSFER
// ============================================================

for (const type of [
  "return",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
]) {
  for (const assignmentMode of ["mobile", "fixed"]) {
    test(`Respinge alocarea ${assignmentMode} la ${type}`, () => {
      const item =
        type === "return"
          ? createReturnItem({ assignmentMode })
          : createItem({ assignmentMode });

      expectMovementError(
        () => validateMovementItems(type, [item]),
        "items.0.assignmentMode",
      );
    });
  }
}
