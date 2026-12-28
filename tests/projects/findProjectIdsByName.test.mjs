import test from "node:test";
import assert from "node:assert/strict";

import { createFindModel } from "../helpers/createFindModel.mjs";
import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm utilitarul pentru neutralizarea expresiilor regulate.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");

// Încărcăm constructorul reutilizabil al filtrului după denumire.
const buildNameFilterModule = loadModule(
  "src/shared/server/filters/buildNameFilter.ts",
  {
    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

// Simulăm modelul Mongoose pentru fiecare test.
function fixture(projects = []) {
  const { model: ProjectModel, calls } = createFindModel(projects);

  // Încărcăm repository-ul cu modelul simulat.
  const { findProjectIdsByName } = loadModule(
    "src/features/projects/server/repositories/projectRepo.ts",
    {
      "@/features/projects/server/models/project.model": {
        __esModule: true,
        default: ProjectModel,
      },
      "@/shared/server/filters/buildNameFilter": buildNameFilterModule,

      "@/shared/server/repositories/findEntitiesByIds": {
        findEntitiesByIds() {
          throw new Error(
            "Căutarea după identificatori nu este așteptată în acest test.",
          );
        },
      },
    },
  );

  return {
    findProjectIdsByName,
    calls,
  };
}

// ============================================================
// CĂUTĂRI GOALE
// ============================================================

for (const value of ["", "   ", "\t\n"]) {
  test(`Nu interoghează modelul pentru ${JSON.stringify(value)}`, async () => {
    const f = fixture();

    const result = await f.findProjectIdsByName(value);

    assert.deepEqual([...result], []);
    assert.equal(f.calls.length, 0);
  });
}

// ============================================================
// CONSTRUIREA INTEROGĂRII
// ============================================================

test("Construiește filtrul după denumirea proiectului", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Central");

  assert.deepEqual(f.calls[0].filter, {
    name: {
      $regex: "Central",
      $options: "i",
    },
  });
});

test("Elimină spațiile exterioare", async () => {
  const f = fixture();

  await f.findProjectIdsByName("  Proiect Test  ");

  assert.equal(f.calls[0].filter.name.$regex, "Proiect Test");
});

test("Neutralizează caracterele speciale", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Proiect (A)+");

  assert.equal(f.calls[0].filter.name.$regex, "Proiect \\(A\\)\\+");
});

test("Păstrează diacriticele românești", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Clădire București");

  assert.equal(f.calls[0].filter.name.$regex, "Clădire București");
});

test("Permite identificarea proiectelor indiferent de status", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Test");

  assert.equal(Object.hasOwn(f.calls[0].filter, "status"), false);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRII
// ============================================================

test("Solicită exclusiv identificatorul proiectului", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Test");

  assert.deepEqual(f.calls[0].projection, {
    _id: 0,
    id: 1,
  });
});

test("Utilizează lean pentru a evita hidratarea documentelor", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Test");

  assert.equal(f.calls[0].lean, true);
});

test("Execută o singură interogare pentru fiecare căutare", async () => {
  const f = fixture();

  await f.findProjectIdsByName("Test");

  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].exec, true);
});

// ============================================================
// REZULTATELE RETURNATE
// ============================================================

test("Returnează o listă goală când nu există rezultate", async () => {
  const f = fixture([]);

  const result = await f.findProjectIdsByName("Inexistent");

  assert.deepEqual([...result], []);
});

test("Returnează identificatorul unui singur proiect", async () => {
  const f = fixture([{ id: "PJ0001" }]);

  const result = await f.findProjectIdsByName("Test");

  assert.deepEqual([...result], ["PJ0001"]);
});

test("Returnează identificatorii tuturor proiectelor găsite", async () => {
  const f = fixture([{ id: "PJ0001" }, { id: "PJ0002" }, { id: "PJ0003" }]);

  const result = await f.findProjectIdsByName("Test");

  assert.deepEqual([...result], ["PJ0001", "PJ0002", "PJ0003"]);
});

test("Nu returnează proprietăți suplimentare ale proiectelor", async () => {
  const f = fixture([
    {
      id: "PJ0001",
      name: "Proiect Test",
      status: "Activ",
    },
  ]);

  const result = await f.findProjectIdsByName("Test");

  assert.deepEqual([...result], ["PJ0001"]);
});
