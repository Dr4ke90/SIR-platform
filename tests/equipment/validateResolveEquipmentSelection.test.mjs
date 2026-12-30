import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { loadEquipmentQueryValidators } from "../helpers/loadEquipmentQueryValidators.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR
// ============================================================

// Reutilizăm validatorii reali ai inventarului.
const validators = loadEquipmentQueryValidators();

const { EquipmentQueryError, EQUIPMENT_QUERY_LIMITS } = validators;

// Încărcăm limitele operațiunilor în masă.
const bulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

const { EQUIPMENT_BULK_LIMITS } = bulkConstants;

// Încărcăm configurația categoriilor.
const categories = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

// Încărcăm configurația tipurilor și prefixelor de inventar.
const equipmentTypes = loadModule(
  "src/features/equipment/constants/equipmentTypes.ts",
  {
    "@/features/equipment/constants/equipmentCategorys": categories,
  },
);

// Încărcăm validatorul selecției globale.
const { validateResolveEquipmentSelection } = loadModule(
  "src/features/equipment/server/validators/validateResolveEquipmentSelection.ts",
  {
    "@/features/equipment/constants/equipmentBulk.constants": bulkConstants,

    "@/features/equipment/constants/equipmentQuery.constants": validators,

    "@/features/equipment/constants/equipmentTypes": equipmentTypes,

    "@/features/equipment/server/errors/EquipmentQueryError": validators,

    "@/features/equipment/server/validators/validateEquipmentQuery": validators,
  },
);

// ============================================================
// FUNCȚII AUXILIARE
// ============================================================

// Construim o cerere sintetică validă.
function createPayload(overrides = {}) {
  return {
    criteria: {
      search: "Laptop",
      filters: {
        group: "sisteme",
        stockStatus: "Disponibil",
      },
    },
    excludedIds: [],
    expectedCount: 10,
    ...overrides,
  };
}

// Verificăm tipul erorii, codul HTTP și câmpul invalid.
function expectSelectionError(payload, field) {
  assert.throws(
    () => validateResolveEquipmentSelection(payload),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 400);

      if (field !== undefined) {
        assert.equal(error.field, field);
      }

      return true;
    },
  );
}

// Determinăm limita reală a selecției procesabile.
const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// CERERI VALIDE
// ============================================================

test("Acceptă o selecție globală validă", () => {
  const result = validateResolveEquipmentSelection(createPayload());

  assert.equal(result.expectedCount, 10);
  assert.equal(result.criteria.search, "Laptop");
  assert.equal(result.criteria.filters.group, "sisteme");
  assert.equal(result.criteria.filters.stockStatus, "Disponibil");

  assert.deepEqual([...result.excludedIds], []);
});

test("Acceptă o selecție fără filtre și fără căutare", () => {
  const result = validateResolveEquipmentSelection(
    createPayload({
      criteria: {
        filters: {},
      },
    }),
  );

  assert.equal(result.criteria.search, undefined);
  assert.deepEqual({ ...result.criteria.filters }, {});
});

test("Acceptă filtre textuale și relaționale simultan", () => {
  const filters = {
    model: "Model Test",
    custodianName: "Angajat Test",
    projectName: "Proiect Test",
    departmentName: "Departament Test",
    ownerDepartmentName: "IT",
    assignmentMode: "mobile",
  };

  const result = validateResolveEquipmentSelection(
    createPayload({
      criteria: { filters },
    }),
  );

  assert.deepEqual({ ...result.criteria.filters }, filters);
});

test("Normalizează căutarea și filtrele textuale", () => {
  const result = validateResolveEquipmentSelection(
    createPayload({
      criteria: {
        search: "  Laptop  ",
        filters: {
          model: "  Model Test  ",
        },
      },
    }),
  );

  assert.equal(result.criteria.search, "Laptop");
  assert.equal(result.criteria.filters.model, "Model Test");
});

test("Ignoră căutarea sub lungimea minimă", () => {
  const result = validateResolveEquipmentSelection(
    createPayload({
      criteria: {
        search: "A",
        filters: {},
      },
    }),
  );

  assert.equal(result.criteria.search, undefined);
});

// ============================================================
// VALIDAREA STRUCTURII CERERII
// ============================================================

const invalidPayloads = [null, undefined, [], true, 123, "invalid"];

for (const payload of invalidPayloads) {
  test(`Respinge cererea invalidă ${JSON.stringify(payload)}`, () => {
    expectSelectionError(payload);
  });
}

test("Respinge proprietățile suplimentare ale cererii", () => {
  expectSelectionError(
    createPayload({
      additionalField: "Test",
    }),
  );
});

test("Respinge lipsa criteriilor", () => {
  expectSelectionError(createPayload({ criteria: undefined }), "criteria");
});

test("Respinge criteriile transmise ca listă", () => {
  expectSelectionError(createPayload({ criteria: [] }), "criteria");
});

test("Respinge lipsa obiectului de filtre", () => {
  expectSelectionError(
    createPayload({
      criteria: {},
    }),
    "filters",
  );
});

test("Respinge filtrele transmise ca listă", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: [],
      },
    }),
    "filters",
  );
});

// ============================================================
// PAGINARE ȘI SORTARE
// ============================================================

// Paginarea și sortarea nu fac parte din criteriile selecției.
for (const field of ["page", "pageSize", "sortBy", "sortDirection"]) {
  test(`Respinge parametrul ${field} în criterii`, () => {
    expectSelectionError(
      createPayload({
        criteria: {
          filters: {},
          [field]: "Test",
        },
      }),
    );
  });

  test(`Respinge parametrul ${field} în filtre`, () => {
    expectSelectionError(
      createPayload({
        criteria: {
          filters: {
            [field]: "Test",
          },
        },
      }),
      "filters",
    );
  });
}

// ============================================================
// VALIDAREA FILTRELOR
// ============================================================

test("Respinge filtrele necunoscute", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          unknownField: "Test",
        },
      },
    }),
    "filters",
  );
});

test("Respinge statusurile necunoscute", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          stockStatus: "Invalid",
        },
      },
    }),
    "stockStatus",
  );
});

test("Respinge grupurile necunoscute", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          group: "invalid",
        },
      },
    }),
    "group",
  );
});

test("Respinge modurile de alocare necunoscute", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          assignmentMode: "invalid",
        },
      },
    }),
    "assignmentMode",
  );
});

test("Respinge filtrele cu valori netextuale", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          model: 123,
        },
      },
    }),
    "model",
  );
});

test("Respinge obiectele introduse ca valori ale filtrelor", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          model: { value: "Test" },
        },
      },
    }),
    "model",
  );
});

test("Respinge filtrele care conțin exclusiv spații", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        filters: {
          model: "   ",
        },
      },
    }),
    "model",
  );
});

// ============================================================
// VALIDAREA CĂUTĂRII GLOBALE
// ============================================================

test("Respinge căutarea globală netextuală", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        search: 123,
        filters: {},
      },
    }),
    "search",
  );
});

test("Respinge depășirea lungimii maxime a căutării", () => {
  expectSelectionError(
    createPayload({
      criteria: {
        search: "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_SEARCH_LENGTH + 1),
        filters: {},
      },
    }),
    "search",
  );
});

// ============================================================
// VALIDAREA IDENTIFICATORILOR EXCLUȘI
// ============================================================

test("Acceptă excluderea echipamentelor din categorii diferite", () => {
  const excludedIds = ["CIT0001", "CTB0002", "CTM0003"];

  const result = validateResolveEquipmentSelection(
    createPayload({ excludedIds }),
  );

  assert.deepEqual([...result.excludedIds], excludedIds);
});

test("Normalizează identificatorii excluși", () => {
  const result = validateResolveEquipmentSelection(
    createPayload({
      excludedIds: ["  CIT0001  "],
    }),
  );

  assert.deepEqual([...result.excludedIds], ["CIT0001"]);
});

test("Respinge lipsa listei de excluderi", () => {
  expectSelectionError(
    createPayload({ excludedIds: undefined }),
    "excludedIds",
  );
});

test("Respinge identificatorii excluși duplicați", () => {
  expectSelectionError(
    createPayload({
      excludedIds: ["CIT0001", "CIT0001"],
    }),
    "excludedIds",
  );
});

test("Respinge duplicatele după normalizare", () => {
  expectSelectionError(
    createPayload({
      excludedIds: ["CIT0001", " CIT0001 "],
    }),
    "excludedIds",
  );
});

const invalidIds = [
  "",
  "   ",
  "INVALID",
  "CIT",
  "CITABC",
  "CIT-001",
  "XYZ0001",
  123,
  null,
  {},
  [],
];

for (const id of invalidIds) {
  test(`Respinge identificatorul exclus ${JSON.stringify(id)}`, () => {
    expectSelectionError(
      createPayload({
        excludedIds: [id],
      }),
      "excludedIds",
    );
  });
}

test("Respinge identificatorii care depășesc lungimea maximă", () => {
  expectSelectionError(
    createPayload({
      excludedIds: [`CIT${"1".repeat(EQUIPMENT_QUERY_LIMITS.MAX_ID_LENGTH)}`],
    }),
    "excludedIds",
  );
});

test("Acceptă numărul maxim de excluderi", () => {
  const excludedIds = Array.from(
    { length: EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS },
    (_, index) => `CIT${index + 1}`,
  );

  const result = validateResolveEquipmentSelection(
    createPayload({ excludedIds }),
  );

  assert.equal(
    result.excludedIds.length,
    EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS,
  );
});

test("Respinge depășirea numărului maxim de excluderi", () => {
  const excludedIds = Array.from(
    { length: EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS + 1 },
    (_, index) => `CIT${index + 1}`,
  );

  expectSelectionError(createPayload({ excludedIds }), "excludedIds");
});

// ============================================================
// VALIDAREA NUMĂRULUI AȘTEPTAT
// ============================================================

for (const count of [1, MAX_RESOLVED_ITEMS - 1, MAX_RESOLVED_ITEMS]) {
  test(`Acceptă o selecție de ${count} echipamente`, () => {
    const result = validateResolveEquipmentSelection(
      createPayload({ expectedCount: count }),
    );

    assert.equal(result.expectedCount, count);
  });
}

const invalidCounts = [
  0,
  -1,
  1.5,
  NaN,
  Infinity,
  Number.MAX_SAFE_INTEGER + 1,
  MAX_RESOLVED_ITEMS + 1,
  15000,
  "100",
  true,
  null,
  undefined,
];

for (const count of invalidCounts) {
  test(`Respinge numărul așteptat ${String(count)}`, () => {
    expectSelectionError(
      createPayload({ expectedCount: count }),
      "expectedCount",
    );
  });
}

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică obiectul original al cererii", () => {
  const payload = createPayload({
    excludedIds: ["  CIT0001  "],
  });

  const original = structuredClone(payload);

  validateResolveEquipmentSelection(payload);

  assert.deepEqual(payload, original);
});

// Nu permitem utilizarea filtrelor eliminate din inventar
// pentru determinarea selecțiilor globale.
for (const field of ["locationId", "locationName"]) {
  test(`Respinge filtrul eliminat ${field} la selecția globală`, () => {
    expectSelectionError(
      createPayload({
        criteria: {
          filters: {
            [field]: "Test",
          },
        },
      }),
      "filters",
    );
  });
}
