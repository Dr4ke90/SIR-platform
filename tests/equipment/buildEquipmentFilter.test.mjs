import test from "node:test";
import assert from "node:assert/strict";

import { loadEquipmentFilter } from "../helpers/loadEquipmentFilter.mjs";

// Administratorul are acces complet la inventar.
const admin = {
  role: "admin",
  rights: [],
};

// Construim utilizatori sintetici cu permisiuni personalizate.
function createUser(rights = []) {
  return {
    role: "user",
    rights,
  };
}

// Gestiuni sintetice pentru verificarea amplasării.
const placements = [
  {
    id: "G001",
    name: "Gestiune IT",
    departmentId: "D001",
    locationId: "L001",
  },
  {
    id: "G002",
    name: "Gestiune HVAC",
    departmentId: "D002",
    locationId: "L002",
  },
];

// Verificăm erorile de autorizare.
async function expectForbidden(f, user, query = {}) {
  await assert.rejects(f.build(user, query), (error) => {
    assert.ok(error instanceof f.EquipmentQueryError);
    assert.equal(error.statusCode, 403);

    return true;
  });
}

// ============================================================
// AUTORIZAREA INVENTARULUI
// ============================================================

test("Administratorul primește un filtru gol fără restricții", async () => {
  const f = loadEquipmentFilter();

  assert.deepEqual(await f.build(admin), {});
  assert.equal(f.totalCalls(), 0);
});

test("Respinge utilizatorul fără acces la inventar", async () => {
  const f = loadEquipmentFilter();

  await expectForbidden(f, createUser());

  assert.equal(f.totalCalls(), 0);
});

test("Respinge utilizatorul neautentificat", async () => {
  const f = loadEquipmentFilter();

  await expectForbidden(f, null);

  assert.equal(f.totalCalls(), 0);
});

test("Permisiunile altor module nu oferă acces la inventar", async () => {
  const f = loadEquipmentFilter();

  await expectForbidden(f, createUser(["employees.view", "projects.view"]));

  assert.equal(f.totalCalls(), 0);
});

test("Accesul complet permite vizualizarea tuturor categoriilor", async () => {
  const f = loadEquipmentFilter();

  const user = createUser(["equipment.view", "phones.view", "tablets.view"]);

  assert.deepEqual(await f.build(user), {});
  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// VIZIBILITATEA CATEGORIILOR
// ============================================================

for (const permission of ["equipment.view", "phones.view", "tablets.view"]) {
  test(`Aplică restricțiile pentru ${permission}`, async () => {
    const f = loadEquipmentFilter();

    const result = await f.build(createUser([permission]));

    assert.notDeepEqual(result, {});
    assert.notEqual(result, null);
    assert.equal(f.totalCalls(), 0);
  });
}

// ============================================================
// AUTORIZAREA FILTRELOR PROTEJATE
// ============================================================

const protectedFilters = [
  { custodianId: "E001" },
  { custodianName: "Angajat Test" },
  { projectId: "P001" },
  { projectName: "Proiect Test" },
];

for (const filters of protectedFilters) {
  const field = Object.keys(filters)[0];

  test(`Respinge filtrul neautorizat ${field} înainte de interogări`, async () => {
    const f = loadEquipmentFilter();

    await expectForbidden(f, createUser(["equipment.view"]), {
      filters,
      search: "Lenovo",
    });

    assert.equal(f.totalCalls(), 0);
  });
}

// ============================================================
// FILTRE DIRECTE
// ============================================================

test("Aplică filtrul pentru tipul echipamentului", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      type: "Laptop",
    },
  });

  assert.deepEqual(result, {
    type: "Laptop",
  });

  assert.equal(f.totalCalls(), 0);
});

test("Aplică filtrarea parțială după model", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      model: "Lenovo",
    },
  });

  assert.deepEqual(result, {
    model: {
      $regex: "Lenovo",
      $options: "i",
    },
  });
});

test("Aplică statusul operațional", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      stockStatus: "Disponibil",
    },
  });

  assert.deepEqual(result, {
    stockStatus: "Disponibil",
  });
});

test("Aplică modul de alocare", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      assignmentMode: "mobile",
    },
  });

  assert.deepEqual(result, {
    assignmentMode: "mobile",
  });
});

test("Combină proprietățile directe, statusul și alocarea", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      type: "Laptop",
      stockStatus: "Pierdut",
      assignmentMode: "mobile",
    },
  });

  assert.deepEqual(result, {
    $and: [
      { type: "Laptop" },
      { stockStatus: "Pierdut" },
      { assignmentMode: "mobile" },
    ],
  });

  assert.equal(f.totalCalls(), 0);
});

// ============================================================
// FILTRE RELAȚIONALE
// ============================================================

test("Filtrează după responsabilul identificat", async () => {
  const f = loadEquipmentFilter({
    employees: ["E001", "E002"],
  });

  const result = await f.build(admin, {
    filters: {
      custodianName: "Angajat",
    },
  });

  assert.deepEqual(result, {
    custodianId: {
      $in: ["E001", "E002"],
    },
  });

  assert.equal(f.totalCalls(), 1);
});

test("Filtrează după departamentul proprietar fără interogări suplimentare", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      ownerDepartmentId: "D001",
    },
  });

  assert.deepEqual(result, {
    ownerDepartmentId: "D001",
  });

  assert.equal(f.totalCalls(), 0);
});

test("Aplică departamentul moștenit din gestiune", async () => {
  const f = loadEquipmentFilter({ placements });

  const result = await f.build(admin, {
    filters: {
      departmentId: "D001",
    },
  });

  assert.deepEqual(result, {
    $or: [
      {
        stockroomId: { $in: ["G001"] },
      },
      {
        departmentId: { $in: ["D001"] },
        stockroomId: { $nin: ["G001", "G002"] },
      },
    ],
  });

  assert.equal(f.calls.placements, 1);
});

// ============================================================
// OPRIREA ANTICIPATĂ A PROCESĂRII
// ============================================================

test("Returnează null când responsabilul nu există", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      custodianName: "Inexistent",
    },
  });

  assert.equal(result, null);
  assert.equal(f.totalCalls(), 1);
});

test("Nu execută căutarea globală când filtrul relațional nu are rezultate", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    filters: {
      projectName: "Inexistent",
    },
    search: "Lenovo",
  });

  assert.equal(result, null);

  assert.deepEqual(f.calls.projects, ["Inexistent"]);
  assert.equal(f.totalCalls(), 1);
});

test("Nu încarcă gestiunile pentru criterii incompatibile", async () => {
  const f = loadEquipmentFilter({
    departments: ["D002"],
    placements,
  });

  const result = await f.build(admin, {
    filters: {
      departmentId: "D001",
      departmentName: "HVAC",
    },
  });

  assert.equal(result, null);
  assert.equal(f.calls.placements, 0);
});

// ============================================================
// CĂUTAREA GLOBALĂ
// ============================================================

test("Ignoră căutarea globală prea scurtă", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    search: "A",
  });

  assert.deepEqual(result, {});
  assert.equal(f.totalCalls(), 0);
});

test("Construiește căutarea globală pentru proprietățile directe", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    search: "Lenovo",
  });

  assert.ok(Array.isArray(result.$or));

  assert.deepEqual(
    result.$or.find((condition) => condition.model),
    {
      model: {
        $regex: "Lenovo",
        $options: "i",
      },
    },
  );

  assert.equal(f.totalCalls(), 4);
});

test("Combină căutarea globală cu filtrele individuale", async () => {
  const f = loadEquipmentFilter();

  const result = await f.build(admin, {
    search: "Lenovo",
    filters: {
      type: "Laptop",
      stockStatus: "Disponibil",
    },
  });

  assert.equal(result.$and.length, 3);

  assert.deepEqual(result.$and[0], {
    type: "Laptop",
  });

  assert.deepEqual(result.$and[1], {
    stockStatus: "Disponibil",
  });

  assert.ok(Array.isArray(result.$and[2].$or));
});

// ============================================================
// SECURITATEA CĂUTĂRII GLOBALE
// ============================================================

test("Păstrează restricțiile de acces în timpul căutării globale", async () => {
  const f = loadEquipmentFilter();

  const user = createUser(["tablets.view"]);

  const permissionFilter = await f.build(user);

  const result = await f.build(user, {
    search: "Samsung",
  });

  assert.deepEqual(result.$and[0], permissionFilter);
  assert.ok(Array.isArray(result.$and[1].$or));
});

test("Nu caută angajați și proiecte fără permisiune", async () => {
  const f = loadEquipmentFilter();

  await f.build(createUser(["equipment.view"]), {
    search: "Test",
  });

  assert.equal(f.calls.employees.length, 0);
  assert.equal(f.calls.projects.length, 0);
  assert.equal(f.totalCalls(), 2);
});

test("Filtrele utilizatorului nu suprascriu restricțiile de acces", async () => {
  const f = loadEquipmentFilter();

  const user = createUser(["tablets.view"]);

  const permissionFilter = await f.build(user);

  const result = await f.build(user, {
    filters: {
      type: "Telefon",
    },
  });

  assert.deepEqual(result, {
    $and: [permissionFilter, { type: "Telefon" }],
  });
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Propagă erorile repository-urilor relaționale", async () => {
  const f = loadEquipmentFilter({
    employees: new Error("Eroare angajați"),
  });

  await assert.rejects(
    f.build(admin, {
      filters: {
        custodianName: "Test",
      },
    }),
    /Eroare angajați/,
  );
});

test("Propagă erorile din căutarea globală", async () => {
  const f = loadEquipmentFilter({
    projects: new Error("Eroare proiecte"),
  });

  await assert.rejects(
    f.build(admin, {
      search: "Test",
    }),
    /Eroare proiecte/,
  );
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică obiectul original al interogării", async () => {
  const f = loadEquipmentFilter();

  const query = Object.freeze({
    search: "Lenovo",
    filters: Object.freeze({
      type: "Laptop",
      stockStatus: "Disponibil",
    }),
  });

  const original = structuredClone(query);

  await f.build(admin, query);

  assert.deepEqual(query, original);
});
