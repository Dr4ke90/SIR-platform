import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm politica reală de autorizare.
const policy = loadModule("src/features/permissions/policy.ts");

const { can, device } = policy;

// Încărcăm constructorul filtrului de permisiuni.
const { buildEquipmentPermissionFilter } = loadModule(
  "src/features/equipment/server/filters/buildEquipmentPermissionFilter.ts",
  {
    "@/features/permissions/policy": policy,
  },
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(user) {
  return structuredClone(buildEquipmentPermissionFilter(user));
}

// Construim un utilizator sintetic cu permisiunile solicitate.
function createUser(rights = []) {
  return {
    role: "user",
    rights,
  };
}

// ============================================================
// EVALUAREA IZOLATĂ A CONDIȚIILOR
// ============================================================

// Simulăm exclusiv operatorii utilizați de filtrul de permisiuni.
// Nu este necesară o conexiune la MongoDB.
function matchesFilter(item, filter) {
  return Object.entries(filter).every(([field, condition]) => {
    if (field === "$or") {
      return condition.some((entry) => matchesFilter(item, entry));
    }

    if (field === "$and") {
      return condition.every((entry) => matchesFilter(item, entry));
    }

    if (field === "$nor") {
      return !condition.some((entry) => matchesFilter(item, entry));
    }

    const value = item[field];

    if (typeof condition === "object" && condition !== null) {
      if (Object.hasOwn(condition, "$in")) {
        return condition.$in.includes(value);
      }

      if (Object.hasOwn(condition, "$regex")) {
        return (
          typeof value === "string" && new RegExp(condition.$regex).test(value)
        );
      }

      throw new Error(`Operator nesimulat pentru proprietatea ${field}`);
    }

    return value === condition;
  });
}

// ============================================================
// ADMINISTRATOR ȘI ACCES RESTRICȚIONAT
// ============================================================

test("Administratorul primește acces la întregul inventar", () => {
  const result = buildFilter({
    role: "admin",
    rights: [],
  });

  assert.deepEqual(result, {});
});

test("Utilizatorul neautentificat nu primește echipamente", () => {
  assert.deepEqual(buildFilter(null), {
    id: { $in: [] },
  });
});

test("Utilizatorul fără permisiuni nu primește echipamente", () => {
  assert.deepEqual(buildFilter(createUser()), {
    id: { $in: [] },
  });
});

test("Utilizatorul fără proprietatea rights nu primește echipamente", () => {
  assert.deepEqual(buildFilter({ role: "user" }), {
    id: { $in: [] },
  });
});

test("Permisiunile altor module nu oferă acces la inventar", () => {
  const user = createUser(["employees.view", "projects.view"]);

  assert.deepEqual(buildFilter(user), {
    id: { $in: [] },
  });
});

test("Permisiunea de editare nu înlocuiește vizualizarea", () => {
  const user = createUser(["equipment.edit", "phones.edit", "tablets.edit"]);

  assert.deepEqual(buildFilter(user), {
    id: { $in: [] },
  });
});

test("Toate permisiunile de vizualizare permit accesul complet", () => {
  const user = createUser(["equipment.view", "phones.view", "tablets.view"]);

  assert.deepEqual(buildFilter(user), {});
});

// ============================================================
// ECHIPAMENTE DE TEST
// ============================================================

// Generăm combinații de identificatori, tipuri și categorii.
// Includem date istorice incomplete și valori contradictorii.
const equipmentIds = ["CIT0001", "CTM0001", "CTB0001", "XYZ0001", undefined];

const equipmentTypes = ["Laptop", "Telefon", "Tableta", undefined];

const equipmentCategories = ["Sisteme-it", "Telefoane", "Tablete", undefined];

const equipmentSamples = [];

for (const id of equipmentIds) {
  for (const type of equipmentTypes) {
    for (const category of equipmentCategories) {
      equipmentSamples.push({
        id,
        type,
        category,
      });
    }
  }
}

// ============================================================
// COMBINAȚIILE DE PERMISIUNI
// ============================================================

const permissionCombinations = [
  [],
  ["equipment.view"],
  ["phones.view"],
  ["tablets.view"],
  ["equipment.view", "phones.view"],
  ["equipment.view", "tablets.view"],
  ["phones.view", "tablets.view"],
  ["equipment.view", "phones.view", "tablets.view"],
];

// Comparăm rezultatul filtrului MongoDB cu politica reală
// pentru fiecare combinație de permisiuni și echipamente.
for (const rights of permissionCombinations) {
  const description = rights.length ? rights.join(", ") : "fără permisiuni";

  test(`Respectă politica de autorizare pentru ${description}`, () => {
    const user = createUser(rights);
    const filter = buildFilter(user);

    for (const item of equipmentSamples) {
      const expected = can(user, device(item), "view");

      const actual = matchesFilter(item, filter);

      assert.equal(
        actual,
        expected,
        `Clasificare incorectă pentru ${JSON.stringify(item)}`,
      );
    }
  });
}

// ============================================================
// COMPATIBILITATEA CU ECHIPAMENTELE ISTORICE
// ============================================================

test("Identifică telefonul exclusiv după prefixul CTM", () => {
  const filter = buildFilter(createUser(["phones.view"]));

  assert.equal(matchesFilter({ id: "CTM0001" }, filter), true);
});

test("Identifică tableta exclusiv după prefixul CTB", () => {
  const filter = buildFilter(createUser(["tablets.view"]));

  assert.equal(matchesFilter({ id: "CTB0001" }, filter), true);
});

test("Identifică telefonul exclusiv după categorie", () => {
  const filter = buildFilter(createUser(["phones.view"]));

  assert.equal(matchesFilter({ category: "Telefoane" }, filter), true);
});

test("Identifică tableta exclusiv după categorie", () => {
  const filter = buildFilter(createUser(["tablets.view"]));

  assert.equal(matchesFilter({ category: "Tablete" }, filter), true);
});

// ============================================================
// PRIORITATEA CLASIFICĂRII
// ============================================================

test("Clasificarea telefonului are prioritate asupra tabletei", () => {
  const item = {
    id: "CTB0001",
    type: "Telefon",
    category: "Tablete",
  };

  const phoneFilter = buildFilter(createUser(["phones.view"]));
  const tabletFilter = buildFilter(createUser(["tablets.view"]));

  assert.equal(matchesFilter(item, phoneFilter), true);
  assert.equal(matchesFilter(item, tabletFilter), false);
});

test("Echipamentele generale exclud telefoanele și tabletele", () => {
  const filter = buildFilter(createUser(["equipment.view"]));

  assert.equal(matchesFilter({ type: "Laptop" }, filter), true);
  assert.equal(matchesFilter({ type: "Telefon" }, filter), false);
  assert.equal(matchesFilter({ type: "Tableta" }, filter), false);
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică permisiunile utilizatorului", () => {
  const user = Object.freeze({
    role: "user",
    rights: Object.freeze(["equipment.view"]),
  });

  const original = structuredClone(user);

  buildFilter(user);

  assert.deepEqual(user, original);
});
