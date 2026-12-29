import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createFindModel } from "../helpers/createFindModel.mjs";

// ============================================================
// ÎNCĂRCAREA DEPENDENȚELOR
// ============================================================

// Încărcăm configurația reală a limitelor.
const bulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

const { EQUIPMENT_BULK_LIMITS } = bulkConstants;

// Încărcăm proiecția reală a selecției.
const projectionModule = loadModule(
  "src/features/equipment/server/projections/equipmentSelectionProjection.ts",
);

// Determinăm limita maximă configurată.
const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// FUNCȚII AUXILIARE
// ============================================================

// Încărcăm repository-ul cu un model Mongoose simulat.
function createRepository(records = []) {
  const { model, calls } = createFindModel(records);

  const repository = loadModule(
    "src/features/equipment/server/repositories/equipmentSelectionRepo.ts",
    {
      "@/features/equipment/server/models/equipmentBaseSchema": {
        default: model,
      },

      "@/features/equipment/constants/equipmentBulk.constants": bulkConstants,

      "@/features/equipment/server/projections/equipmentSelectionProjection":
        projectionModule,
    },
  );

  return {
    ...repository,
    calls,
  };
}

// Generăm echipamente sintetice.
function createRecords(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `CIT${String(index + 1).padStart(5, "0")}`,
    type: "Laptop",
    category: "Sisteme-it",
    stockStatus: "Disponibil",
  }));
}

// ============================================================
// EXECUTAREA INTEROGĂRII
// ============================================================

test("Execută o singură interogare pentru selecție", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].exec, true);
});

test("Utilizează lean pentru reducerea consumului de memorie", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.equal(calls[0].lean, true);
});

test("Utilizează regulile de comparare ale inventarului", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.deepEqual(calls[0].collation, {
    locale: "en",
    numericOrdering: true,
  });
});

test("Returnează o listă goală în lipsa rezultatelor", async () => {
  const { getEquipmentSelection } = createRepository();

  const result = await getEquipmentSelection({}, []);

  assert.deepEqual(result, []);
});

test("Returnează echipamentele furnizate de model", async () => {
  const records = createRecords(10);

  const { getEquipmentSelection } = createRepository(records);

  const result = await getEquipmentSelection({}, []);

  assert.deepEqual(result, records);
});

// ============================================================
// PROIECȚIA MONGODB
// ============================================================

test("Solicită exclusiv proprietățile necesare eligibilității", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.deepEqual(calls[0].projection, {
    _id: 0,
    id: 1,
    type: 1,
    category: 1,
    stockStatus: 1,
    assignmentMode: 1,
    custodianId: 1,
    stockroomId: 1,
  });
});

test("Exclude identificatorul intern MongoDB", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.equal(calls[0].projection._id, 0);
});

test("Nu solicită proprietățile inutile selecției", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  const excludedFields = [
    "model",
    "series",
    "config",
    "price",
    "notes",
    "logs",
    "stockHistory",
    "pvRef",
    "createdAt",
    "updatedAt",
    "createdBy",
    "updatedBy",
  ];

  for (const field of excludedFields) {
    assert.equal(Object.hasOwn(calls[0].projection, field), false);
  }
});

// ============================================================
// FILTRELE INVENTARULUI
// ============================================================

test("Păstrează filtrul original când nu există excluderi", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  const filter = {
    stockStatus: "Disponibil",
    category: "Sisteme-it",
  };

  await getEquipmentSelection(filter, []);

  assert.deepEqual(calls[0].filter, filter);
});

test("Păstrează condițiile de acces ale inventarului", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  const filter = {
    $and: [
      {
        ownerDepartmentId: "D001",
      },
      {
        category: {
          $in: ["Sisteme-it", "Accesorii"],
        },
      },
    ],
  };

  await getEquipmentSelection(filter, []);

  assert.deepEqual(calls[0].filter, filter);
});

// ============================================================
// EXCLUDEREA ECHIPAMENTELOR
// ============================================================

test("Adaugă excluderile utilizând operatorul $nin", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  const filter = {
    stockStatus: "Disponibil",
  };

  const excludedIds = ["CIT0001", "CIT0002"];

  await getEquipmentSelection(filter, excludedIds);

  assert.deepEqual(calls[0].filter, {
    $and: [
      filter,
      {
        id: {
          $nin: excludedIds,
        },
      },
    ],
  });
});

test("Păstrează filtrul existent asupra identificatorului", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  const filter = {
    id: {
      $in: ["CIT0001", "CIT0002", "CIT0003"],
    },
  };

  await getEquipmentSelection(filter, ["CIT0002"]);

  assert.deepEqual(calls[0].filter, {
    $and: [
      filter,
      {
        id: {
          $nin: ["CIT0002"],
        },
      },
    ],
  });
});

test("Nu introduce condiții suplimentare pentru excluderi goale", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.deepEqual(calls[0].filter, {});
});

test("Nu modifică filtrul și identificatorii originali", async () => {
  const { getEquipmentSelection } = createRepository();

  const filter = {
    stockStatus: "Disponibil",
    category: "Sisteme-it",
  };

  const excludedIds = ["CIT0001", "CIT0002"];

  const originalFilter = structuredClone(filter);
  const originalIds = [...excludedIds];

  await getEquipmentSelection(filter, excludedIds);

  assert.deepEqual(filter, originalFilter);
  assert.deepEqual(excludedIds, originalIds);
});

// ============================================================
// LIMITAREA REZULTATELOR
// ============================================================

test("Solicită un document suplimentar pentru detectarea depășirii limitei", async () => {
  const { getEquipmentSelection, calls } = createRepository();

  await getEquipmentSelection({}, []);

  assert.equal(calls[0].limit, MAX_RESOLVED_ITEMS + 1);
});

test("Returnează integral un lot aflat la limita permisă", async () => {
  const records = createRecords(MAX_RESOLVED_ITEMS);

  const { getEquipmentSelection } = createRepository(records);

  const result = await getEquipmentSelection({}, []);

  assert.equal(result.length, MAX_RESOLVED_ITEMS);
});

test("Permite detectarea unui lot care depășește limita", async () => {
  const records = createRecords(MAX_RESOLVED_ITEMS + 1);

  const { getEquipmentSelection } = createRepository(records);

  const result = await getEquipmentSelection({}, []);

  assert.equal(result.length, MAX_RESOLVED_ITEMS + 1);
});

test("Limitează rezultatele pentru 15.000 de echipamente sintetice", async () => {
  const records = createRecords(15000);

  const { getEquipmentSelection, calls } = createRepository(records);

  const result = await getEquipmentSelection({}, []);

  assert.equal(result.length, MAX_RESOLVED_ITEMS + 1);

  assert.equal(calls.length, 1);
});

// ============================================================
// VERIFICAREA IDENTIFICATORILOR EXCLUȘI
// ============================================================

test("Nu execută interogări în lipsa excluderilor", async () => {
  const { getMatchingExcludedEquipmentIds, calls } = createRepository();

  const result = await getMatchingExcludedEquipmentIds({}, []);

  assert.deepEqual([...result], []);
  assert.equal(calls.length, 0);
});

test("Verifică excluderile folosind filtrul autorizat", async () => {
  const { getMatchingExcludedEquipmentIds, calls } = createRepository();

  const filter = {
    stockStatus: "Disponibil",
    ownerDepartmentId: "D001",
  };

  const excludedIds = ["CIT0001", "CIT0002"];

  await getMatchingExcludedEquipmentIds(filter, excludedIds);

  assert.deepEqual(calls[0].filter, {
    $and: [
      filter,
      {
        id: {
          $in: excludedIds,
        },
      },
    ],
  });
});

test("Solicită exclusiv identificatorii excluși", async () => {
  const { getMatchingExcludedEquipmentIds, calls } = createRepository();

  await getMatchingExcludedEquipmentIds({}, ["CIT0001"]);

  assert.deepEqual(calls[0].projection, {
    _id: 0,
    id: 1,
  });

  assert.equal(calls[0].lean, true);
  assert.equal(calls[0].exec, true);
});

test("Limitează verificarea excluderilor la numărul solicitat plus unu", async () => {
  const { getMatchingExcludedEquipmentIds, calls } = createRepository();

  const excludedIds = ["CIT0001", "CIT0002"];

  await getMatchingExcludedEquipmentIds({}, excludedIds);

  assert.equal(calls[0].limit, 3);
});

test("Returnează exclusiv identificatorii găsiți", async () => {
  const { getMatchingExcludedEquipmentIds } = createRepository([
    { id: "CIT0001" },
    { id: "CIT0002" },
  ]);

  const result = await getMatchingExcludedEquipmentIds({}, [
    "CIT0001",
    "CIT0002",
  ]);

  assert.deepEqual([...result], ["CIT0001", "CIT0002"]);
});
