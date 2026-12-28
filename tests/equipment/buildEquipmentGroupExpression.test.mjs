import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { evaluateMongoExpression } from "../helpers/evaluateMongoExpression.mjs";

// Încărcăm politica reală de clasificare.
const policyModule = loadModule("src/features/permissions/policy.ts");

const categoriesModule = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

// Încărcăm configurația reală utilizată în interfață.
const filtersModule = loadModule(
  "src/features/equipment/constants/equipmentFilters.ts",
  {
    "./equipmentCategorys": categoriesModule,
    "@/features/permissions/policy": policyModule,
  },
);

const { EQUIPMENT_GROUPS, matchesGroup } = filtersModule;

// Încărcăm expresia utilizată de MongoDB.
const { buildEquipmentGroupExpression } = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentGroupExpression.ts",
  {
    "@/features/equipment/constants/equipmentFilters": filtersModule,
  },
);

const expression = buildEquipmentGroupExpression();

// Evaluăm categoria calculată pentru un document sintetic.
function classify(item) {
  return evaluateMongoExpression(expression, item);
}

// ============================================================
// CATEGORII GENERALE
// ============================================================

for (const group of EQUIPMENT_GROUPS) {
  if (!("category" in group)) {
    continue;
  }

  test(`Clasifică echipamentele din categoria ${group.label}`, () => {
    assert.equal(
      classify({
        id: "TEST001",
        category: group.category,
      }),
      group.value,
    );
  });
}

// ============================================================
// TELEFOANE ȘI TABLETE
// ============================================================

const mobileCases = [
  [{ type: "Telefon" }, "telefoane"],
  [{ category: "Telefoane" }, "telefoane"],
  [{ id: "CTM0001" }, "telefoane"],

  [{ type: "Tableta" }, "tablete"],
  [{ category: "Tablete" }, "tablete"],
  [{ id: "CTB0001" }, "tablete"],
];

for (const [item, expected] of mobileCases) {
  test(`Identifică ${expected} după ${Object.keys(item)[0]}`, () => {
    assert.equal(classify(item), expected);
  });
}

// ============================================================
// PRIORITATEA CLASIFICĂRII
// ============================================================

test("Telefonul are prioritate asupra tabletei", () => {
  assert.equal(
    classify({
      id: "CTB0001",
      type: "Telefon",
    }),
    "telefoane",
  );
});

test("Prefixul telefonului are prioritate asupra categoriei generale", () => {
  assert.equal(
    classify({
      id: "CTM0001",
      category: "Sisteme-it",
    }),
    "telefoane",
  );
});

test("Prefixul tabletei are prioritate asupra categoriei generale", () => {
  assert.equal(
    classify({
      id: "CTB0001",
      category: "Periferice",
    }),
    "tablete",
  );
});

// ============================================================
// DOCUMENTE ISTORICE ȘI VALORI NECUNOSCUTE
// ============================================================

test("Returnează null pentru categoria necunoscută", () => {
  assert.equal(
    classify({
      id: "TEST001",
      category: "Necunoscută",
    }),
    null,
  );
});

test("Returnează null pentru documentul fără informații", () => {
  assert.equal(classify({}), null);
});

test("Acceptă identificatorul null", () => {
  assert.equal(classify({ id: null }), null);
});

test("Nu confundă prefixul cu o secvență din interiorul ID-ului", () => {
  assert.equal(classify({ id: "TESTCTM001" }), null);
});

// ============================================================
// COMPATIBILITATE CU INTERFAȚA
// ============================================================

test("Clasificarea MongoDB corespunde filtrelor din interfață", () => {
  const ids = ["CTM0001", "CTB0001", "CIT0001", "", undefined];

  const types = ["Telefon", "Tableta", "Laptop", undefined];

  const categories = [
    ...Object.values(categoriesModule.EQUIPMENT_CATEGORIES),
    "Necunoscută",
    undefined,
  ];

  for (const id of ids) {
    for (const type of types) {
      for (const category of categories) {
        const item = { id, type, category };

        const expected =
          EQUIPMENT_GROUPS.find((group) => matchesGroup(item, group))?.value ??
          null;

        assert.equal(
          classify(item),
          expected,
          `Clasificare diferită pentru ${JSON.stringify(item)}`,
        );
      }
    }
  }
});
