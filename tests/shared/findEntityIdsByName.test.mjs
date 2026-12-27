import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createFindModel } from "../helpers/createFindModel.mjs";

// Încărcăm utilitarele reale utilizate de funcția comună.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");

const buildNameFilterModule = loadModule(
  "src/shared/server/filters/buildNameFilter.ts",
  {
    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

const mergeEntityIdsModule = loadModule("src/shared/utils/mergeEntityIds.ts");

const { findEntityIdsByName } = loadModule(
  "src/shared/server/repositories/findEntityIdsByName.ts",
  {
    "@/shared/server/filters/buildNameFilter": buildNameFilterModule,
    "@/shared/utils/mergeEntityIds": mergeEntityIdsModule,
  },
);

// Pregătim modelele simulate pentru ambele colecții.
function fixture(currentRecords = [], legacyRecords = []) {
  const current = createFindModel(currentRecords);
  const legacy = createFindModel(legacyRecords);

  return {
    current,
    legacy,

    find(name, kind = "departments") {
      return findEntityIdsByName({
        name,
        model: current.model,
        legacyModel: legacy.model,
        kind,
      });
    },
  };
}

// ============================================================
// CĂUTĂRI GOALE
// ============================================================

for (const value of ["", "   ", "\t\n"]) {
  test(`Nu interoghează colecțiile pentru ${JSON.stringify(value)}`, async () => {
    const f = fixture();

    const result = await f.find(value);

    assert.deepEqual([...result], []);
    assert.equal(f.current.calls.length, 0);
    assert.equal(f.legacy.calls.length, 0);
  });
}

// ============================================================
// CONSTRUIREA INTEROGĂRILOR
// ============================================================

test("Construiește filtrul pentru colecția actuală", async () => {
  const f = fixture();

  await f.find("Test");

  assert.deepEqual(f.current.calls[0].filter, {
    name: {
      $regex: "Test",
      $options: "i",
    },
  });
});

for (const kind of ["departments", "locations", "stockrooms"]) {
  test(`Aplică tipul istoric corect pentru ${kind}`, async () => {
    const f = fixture();

    await f.find("Test", kind);

    assert.deepEqual(f.legacy.calls[0].filter, {
      name: {
        $regex: "Test",
        $options: "i",
      },
      kind,
    });
  });
}

test("Nu aplică proprietatea kind asupra colecției actuale", async () => {
  const f = fixture();

  await f.find("Test");

  assert.equal(Object.hasOwn(f.current.calls[0].filter, "kind"), false);
});

test("Normalizează denumirea pentru ambele colecții", async () => {
  const f = fixture();

  await f.find("  Test  ");

  assert.equal(f.current.calls[0].filter.name.$regex, "Test");
  assert.equal(f.legacy.calls[0].filter.name.$regex, "Test");
});

test("Neutralizează caracterele speciale în ambele interogări", async () => {
  const f = fixture();

  await f.find("Test (IT)+");

  const expected = "Test \\(IT\\)\\+";

  assert.equal(f.current.calls[0].filter.name.$regex, expected);
  assert.equal(f.legacy.calls[0].filter.name.$regex, expected);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Solicită exclusiv identificatorii entităților", async () => {
  const f = fixture();

  await f.find("Test");

  const projection = {
    _id: 0,
    id: 1,
  };

  assert.deepEqual(f.current.calls[0].projection, projection);
  assert.deepEqual(f.legacy.calls[0].projection, projection);
});

test("Utilizează lean pentru ambele colecții", async () => {
  const f = fixture();

  await f.find("Test");

  assert.equal(f.current.calls[0].lean, true);
  assert.equal(f.legacy.calls[0].lean, true);
});

test("Execută o singură interogare pentru fiecare colecție", async () => {
  const f = fixture();

  await f.find("Test");

  assert.equal(f.current.calls.length, 1);
  assert.equal(f.legacy.calls.length, 1);
  assert.equal(f.current.calls[0].exec, true);
  assert.equal(f.legacy.calls[0].exec, true);
});

// ============================================================
// COMBINAREA REZULTATELOR
// ============================================================

test("Returnează o listă goală când nu există rezultate", async () => {
  const f = fixture();

  const result = await f.find("Inexistent");

  assert.deepEqual([...result], []);
});

test("Returnează rezultatele din colecția actuală", async () => {
  const f = fixture([{ id: "A1" }, { id: "A2" }]);

  const result = await f.find("Test");

  assert.deepEqual([...result], ["A1", "A2"]);
});

test("Returnează rezultatele din colecția istorică", async () => {
  const f = fixture([], [{ id: "A3" }]);

  const result = await f.find("Test");

  assert.deepEqual([...result], ["A3"]);
});

test("Combină rezultatele ambelor colecții", async () => {
  const f = fixture([{ id: "A1" }], [{ id: "A2" }]);

  const result = await f.find("Test");

  assert.deepEqual([...result], ["A1", "A2"]);
});

test("Elimină identificatorii duplicați", async () => {
  const f = fixture([{ id: "A1" }, { id: "A2" }], [{ id: "A2" }, { id: "A3" }]);

  const result = await f.find("Test");

  assert.deepEqual([...result], ["A1", "A2", "A3"]);
});

test("Elimină identificatorii invalizi și normalizează valorile", async () => {
  const f = fixture(
    [{ id: " A1 " }],
    [{ id: null }, { id: "" }, { id: "   " }, { id: "A2" }, { id: "A1" }],
  );

  const result = await f.find("Test");

  assert.deepEqual([...result], ["A1", "A2"]);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

for (const source of ["current", "legacy"]) {
  test(`Propagă erorile interogării din ${source}`, async () => {
    const f = fixture();

    // Simulăm o eroare la executarea interogării.
    f[source].model.find = () => ({
      lean() {
        return this;
      },

      async exec() {
        throw new Error("Eroare simulată");
      },
    });

    await assert.rejects(f.find("Test"), /Eroare simulată/);
  });
}
