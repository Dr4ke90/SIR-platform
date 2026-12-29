import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// ============================================================
// DEPENDENȚELE REALE
// ============================================================

const policy = loadModule("src/features/permissions/policy.ts");

const bulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

const queryError = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const assignment = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

const assignmentRules = loadModule(
  "src/features/equipment/utils/assignmentModeRules.ts",
  {
    "@/features/equipment/types/equipmentAssignment.type": assignment,
  },
);

const { EquipmentQueryError } = queryError;

const { EQUIPMENT_BULK_LIMITS } = bulkConstants;

const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// DATE SINTETICE
// ============================================================

const admin = {
  role: "admin",
};

const user = {
  role: "user",
  rights: [],
};

function createEquipment(id, overrides = {}) {
  return {
    id,
    type: "Laptop",
    category: "Sisteme-it",
    ...overrides,
  };
}

function createPayload(overrides = {}) {
  return {
    criteria: {
      filters: {
        group: "sisteme",
      },
    },
    excludedIds: [],
    expectedCount: 1,
    ...overrides,
  };
}

// ============================================================
// CONSTRUIREA SERVICIULUI IZOLAT
// ============================================================

function createService({
  items = [createEquipment("CIT0001")],
  matchingIds = [],
  filter = {},
} = {}) {
  // Memorăm apelurile pentru verificarea fluxului de execuție.
  const calls = {
    validation: 0,
    filter: 0,
    selection: 0,
    exclusions: 0,
  };

  const service = loadModule(
    "src/features/equipment/server/services/equipmentSelectionService.ts",
    {
      "@/features/permissions/policy": policy,

      "@/features/equipment/constants/equipmentBulk.constants": bulkConstants,

      "@/features/equipment/server/errors/EquipmentQueryError": queryError,

      "@/features/equipment/types/equipmentAssignment.type": assignment,

      "@/features/equipment/utils/assignmentModeRules": assignmentRules,

      // Validatorul este deja testat separat.
      "@/features/equipment/server/validators/validateResolveEquipmentSelection":
        {
          validateResolveEquipmentSelection(input) {
            calls.validation++;
            return input;
          },
        },

      // Simulăm construirea filtrului autorizat.
      "@/features/equipment/server/services/buildEquipmentFilter": {
        async buildEquipmentFilter() {
          calls.filter++;
          return filter;
        },
      },

      // Simulăm exclusiv citirile repository-ului.
      "@/features/equipment/server/repositories/equipmentSelectionRepo": {
        async getEquipmentSelection() {
          calls.selection++;
          return items;
        },

        async getMatchingExcludedEquipmentIds() {
          calls.exclusions++;
          return matchingIds;
        },
      },
    },
  );

  return {
    ...service,
    calls,
  };
}

// Verificăm erorile controlate ale serviciului.
async function expectSelectionError(promise, statusCode) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof EquipmentQueryError);
    assert.equal(error.statusCode, statusCode);

    return true;
  });
}

// ============================================================
// AUTORIZARE
// ============================================================

test("Respinge utilizatorii obișnuiți înaintea validării", async () => {
  const { resolveEquipmentSelection, calls } = createService();

  await expectSelectionError(
    resolveEquipmentSelection(user, createPayload()),
    403,
  );

  assert.equal(calls.validation, 0);
  assert.equal(calls.filter, 0);
  assert.equal(calls.selection, 0);
  assert.equal(calls.exclusions, 0);
});

test("Permite administratorului rezolvarea selecției", async () => {
  const { resolveEquipmentSelection, calls } = createService();

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.selectedCount, 1);
  assert.equal(calls.validation, 1);
  assert.equal(calls.filter, 1);
  assert.equal(calls.selection, 1);
});

// ============================================================
// REZOLVAREA SELECȚIEI
// ============================================================

test("Returnează exclusiv proprietățile contractului API", async () => {
  const { resolveEquipmentSelection } = createService();

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.deepEqual(Object.keys(result).sort(), [
    "eligibility",
    "equipmentIds",
    "selectedCount",
  ]);

  assert.deepEqual([...result.equipmentIds], ["CIT0001"]);
});

test("Nu verifică excluderile dacă lista este goală", async () => {
  const { resolveEquipmentSelection, calls } = createService();

  await resolveEquipmentSelection(admin, createPayload());

  assert.equal(calls.exclusions, 0);
});

test("Respinge un filtru care nu mai produce rezultate", async () => {
  const { resolveEquipmentSelection, calls } = createService({
    filter: null,
  });

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload()),
    409,
  );

  assert.equal(calls.selection, 0);
});

test("Respinge o selecție care nu mai conține echipamente", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [],
  });

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload()),
    409,
  );
});

test("Respinge modificarea numărului de rezultate", async () => {
  const { resolveEquipmentSelection } = createService();

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload({ expectedCount: 2 })),
    409,
  );
});

// ============================================================
// VERIFICAREA EXCLUDERILOR
// ============================================================

test("Acceptă excluderile care aparțin rezultatelor autorizate", async () => {
  const { resolveEquipmentSelection, calls } = createService({
    matchingIds: ["CIT0002"],
  });

  const result = await resolveEquipmentSelection(
    admin,
    createPayload({
      excludedIds: ["CIT0002"],
    }),
  );

  assert.equal(calls.exclusions, 1);
  assert.equal(result.selectedCount, 1);
});

test("Respinge excluderile inexistente înaintea citirii lotului", async () => {
  const { resolveEquipmentSelection, calls } = createService({
    matchingIds: [],
  });

  await expectSelectionError(
    resolveEquipmentSelection(
      admin,
      createPayload({
        excludedIds: ["CIT9999"],
      }),
    ),
    409,
  );

  assert.equal(calls.selection, 0);
});

test("Respinge identificatorii excluși cu reprezentări diferite", async () => {
  const { resolveEquipmentSelection } = createService({
    matchingIds: ["CIT1"],
  });

  await expectSelectionError(
    resolveEquipmentSelection(
      admin,
      createPayload({
        excludedIds: ["CIT0001"],
      }),
    ),
    409,
  );
});

test("Respinge rezultatele duplicate la verificarea excluderilor", async () => {
  const { resolveEquipmentSelection } = createService({
    matchingIds: ["CIT0002", "CIT0002"],
  });

  await expectSelectionError(
    resolveEquipmentSelection(
      admin,
      createPayload({
        excludedIds: ["CIT0002", "CIT0003"],
      }),
    ),
    409,
  );
});

test("Respinge un echipament exclus prezent în rezultatul final", async () => {
  const { resolveEquipmentSelection } = createService({
    matchingIds: ["CIT0001"],
  });

  await expectSelectionError(
    resolveEquipmentSelection(
      admin,
      createPayload({
        excludedIds: ["CIT0001"],
      }),
    ),
    409,
  );
});

// ============================================================
// INTEGRITATEA LOTULUI
// ============================================================

test("Respinge identificatorii duplicați în rezultatul final", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [createEquipment("CIT0001"), createEquipment("CIT0001")],
  });

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload({ expectedCount: 2 })),
    409,
  );
});

test("Respinge echipamentele fără identificator", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [createEquipment("")],
  });

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload()),
    409,
  );
});

// ============================================================
// ELIGIBILITATEA PRELUĂRII ÎN GESTIUNE
// ============================================================

test("Permite preluarea echipamentelor neclasificate", async () => {
  const { resolveEquipmentSelection } = createService();

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.eligibility.canAssignStockroom, true);
  assert.equal(result.eligibility.canSetAssignmentMode, false);
});

test("Respinge preluarea echipamentelor deja aflate în gestiune", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [
      createEquipment("CIT0001", {
        stockroomId: "G001",
        stockStatus: "Disponibil",
      }),
    ],
  });

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.eligibility.canAssignStockroom, false);
});

test("Permite preluarea echipamentelor istorice din rezervă", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [
      createEquipment("CIT0001", {
        custodianId: "E0000",
      }),
    ],
  });

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.eligibility.canAssignStockroom, true);
});

// ============================================================
// ELIGIBILITATEA MODULUI DE ALOCARE
// ============================================================

test("Permite clasificarea echipamentelor atribuite fără mod de alocare", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [
      createEquipment("CIT0001", {
        stockStatus: "Atribuit",
        custodianId: "E001",
      }),
    ],
  });

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.eligibility.canSetAssignmentMode, true);
  assert.equal(result.eligibility.canAssignStockroom, false);
});

test("Previne suprascrierea modului de alocare existent", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [
      createEquipment("CIT0001", {
        stockStatus: "Atribuit",
        custodianId: "E001",
        assignmentMode: "mobile",
      }),
    ],
  });

  const result = await resolveEquipmentSelection(admin, createPayload());

  assert.equal(result.eligibility.canSetAssignmentMode, false);
});

test("Dezactivează ambele acțiuni pentru un lot incompatibil", async () => {
  const { resolveEquipmentSelection } = createService({
    items: [
      createEquipment("CIT0001"),
      createEquipment("CIT0002", {
        stockStatus: "Atribuit",
        custodianId: "E001",
      }),
    ],
  });

  const result = await resolveEquipmentSelection(
    admin,
    createPayload({ expectedCount: 2 }),
  );

  assert.equal(result.eligibility.canAssignStockroom, false);
  assert.equal(result.eligibility.canSetAssignmentMode, false);
});

// ============================================================
// LIMITELE OPERAȚIUNILOR
// ============================================================

test("Acceptă un lot aflat la limita maximă", async () => {
  const items = Array.from({ length: MAX_RESOLVED_ITEMS }, (_, index) =>
    createEquipment(`CIT${index + 1}`),
  );

  const { resolveEquipmentSelection } = createService({
    items,
  });

  const result = await resolveEquipmentSelection(
    admin,
    createPayload({
      expectedCount: MAX_RESOLVED_ITEMS,
    }),
  );

  assert.equal(result.selectedCount, MAX_RESOLVED_ITEMS);
});

test("Respinge depășirea limitei reale chiar dacă numărul declarat este valid", async () => {
  const items = Array.from({ length: MAX_RESOLVED_ITEMS + 1 }, (_, index) =>
    createEquipment(`CIT${index + 1}`),
  );

  const { resolveEquipmentSelection } = createService({
    items,
  });

  await expectSelectionError(
    resolveEquipmentSelection(admin, createPayload({ expectedCount: 10 })),
    400,
  );
});
