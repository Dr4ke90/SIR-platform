import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm utilitarul real pentru neutralizarea expresiilor regulate.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");
// Încărcăm constructorul reutilizabil al filtrului după nume.
const buildNameFilterModule = loadModule(
  "src/shared/server/filters/buildNameFilter.ts",
  {
    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

// Construim un model Mongoose simulat pentru fiecare test.
function fixture(employees = []) {
  const calls = [];

  const EmployeeModel = {
    find(filter, projection) {
      const call = {
        filter: structuredClone(filter),
        projection: structuredClone(projection),
        lean: false,
        exec: false,
      };

      calls.push(call);

      return {
        lean() {
          call.lean = true;
          return this;
        },

        async exec() {
          call.exec = true;
          return employees;
        },
      };
    },
  };

  // Încărcăm repository-ul cu modelul simulat.
  const { findEmployeeIdsByName } = loadModule(
    "src/features/employees/server/repositories/employeeRepo.ts",
    {
      "@/features/employees/server/models/employee.model": {
        __esModule: true,
        default: EmployeeModel,
      },
      "@/shared/server/filters/buildNameFilter": buildNameFilterModule,
    },
  );

  return {
    findEmployeeIdsByName,
    calls,
  };
}

// ============================================================
// CĂUTĂRI GOALE
// ============================================================

test("Nu interoghează modelul pentru un nume gol", async () => {
  const f = fixture();

  const result = await f.findEmployeeIdsByName("");

  assert.deepEqual([...result], []);
  assert.equal(f.calls.length, 0);
});

test("Nu interoghează modelul pentru un nume format din spații", async () => {
  const f = fixture();

  const result = await f.findEmployeeIdsByName("    ");

  assert.deepEqual([...result], []);
  assert.equal(f.calls.length, 0);
});

// ============================================================
// CONSTRUIREA INTEROGĂRII
// ============================================================

test("Construiește căutarea parțială după nume", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test");

  assert.deepEqual(f.calls[0].filter, {
    name: {
      $regex: "Test",
      $options: "i",
    },
  });
});

test("Elimină spațiile de la începutul și sfârșitul numelui", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("  Angajat Test  ");

  assert.equal(f.calls[0].filter.name.$regex, "Angajat Test");
});

test("Neutralizează caracterele speciale", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test (IT)+");

  assert.equal(f.calls[0].filter.name.$regex, "Test \\(IT\\)\\+");
});

test("Păstrează diacriticele românești", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Ștefan");

  assert.equal(f.calls[0].filter.name.$regex, "Ștefan");
});

test("Permite identificarea angajaților indiferent de status", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test");

  assert.equal(Object.hasOwn(f.calls[0].filter, "status"), false);
});

// ============================================================
// OPTIMIZAREA INTEROGĂRII
// ============================================================

test("Solicită exclusiv identificatorul angajatului", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test");

  assert.deepEqual(f.calls[0].projection, {
    _id: 0,
    id: 1,
  });
});

test("Utilizează lean pentru a evita hidratarea documentelor", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test");

  assert.equal(f.calls[0].lean, true);
});

test("Execută o singură interogare pentru fiecare căutare", async () => {
  const f = fixture();

  await f.findEmployeeIdsByName("Test");

  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].exec, true);
});

// ============================================================
// REZULTATELE RETURNATE
// ============================================================

test("Returnează o listă goală când nu există rezultate", async () => {
  const f = fixture([]);

  const result = await f.findEmployeeIdsByName("Inexistent");

  assert.deepEqual([...result], []);
});

test("Returnează identificatorul unui singur angajat", async () => {
  const f = fixture([{ id: "E0001" }]);

  const result = await f.findEmployeeIdsByName("Test");

  assert.deepEqual([...result], ["E0001"]);
});

test("Returnează identificatorii tuturor angajaților găsiți", async () => {
  const f = fixture([{ id: "E0001" }, { id: "E0002" }, { id: "E0003" }]);

  const result = await f.findEmployeeIdsByName("Test");

  assert.deepEqual([...result], ["E0001", "E0002", "E0003"]);
});

test("Nu returnează proprietăți suplimentare ale angajaților", async () => {
  const f = fixture([
    {
      id: "E0001",
      name: "Angajat Test",
      email: "test@example.com",
      projects: ["PJ001"],
    },
  ]);

  const result = await f.findEmployeeIdsByName("Test");

  assert.deepEqual([...result], ["E0001"]);
});
