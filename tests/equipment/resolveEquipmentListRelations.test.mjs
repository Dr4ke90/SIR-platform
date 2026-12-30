import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm implementarea reală pentru colectarea identificatorilor.
const collectorModule = loadModule(
  "src/features/equipment/server/utils/collectEquipmentRelationIds.ts",
);

const { collectEquipmentRelationIds, collectEquipmentPlacementIds } =
  collectorModule;

// ============================================================
// CONFIGURAREA DEPENDENȚELOR SIMULATE
// ============================================================

function fixture({
  employees = [],
  projects = [],
  stockrooms = [],
  departments = [],
  locations = [],
  canViewEmployees = true,
  canViewProjects = true,
} = {}) {
  const calls = {
    employees: [],
    projects: [],
    stockrooms: [],
    departments: [],
    locations: [],
  };

  // Memorăm identificatorii solicitați fiecărui repository.
  function createLookup(key, records) {
    return async (ids) => {
      calls[key].push([...ids]);

      return records.filter((record) => ids.includes(record.id));
    };
  }

  const { resolveEquipmentListRelations } = loadModule(
    "src/features/equipment/server/services/resolveEquipmentListRelations.ts",
    {
      "@/features/equipment/server/utils/collectEquipmentRelationIds":
        collectorModule,

      "@/features/permissions/policy": {
        can(_user, resource, action) {
          if (action !== "view") return false;

          if (resource === "employees") {
            return canViewEmployees;
          }

          if (resource === "projects") {
            return canViewProjects;
          }

          return false;
        },
      },

      "@/features/employees/server/repositories/employeeRepo": {
        findEmployeesByIds: createLookup("employees", employees),
      },

      "@/features/projects/server/repositories/projectRepo": {
        findProjectsByIds: createLookup("projects", projects),
      },

      "@/features/stockrooms/server/repositories/stockroomRepo": {
        findStockroomsByIds: createLookup("stockrooms", stockrooms),
      },

      "@/features/departments/server/repositories/departmentRepo": {
        findDepartmentsByIds: createLookup("departments", departments),
      },

      "@/features/locations/server/repositories/locationRepo": {
        findLocationsByIds: createLookup("locations", locations),
      },
    },
  );

  return {
    calls,
    // Permitem configurarea relațiilor solicitate de fiecare test.
    resolve: (equipment, options = {}) =>
      resolveEquipmentListRelations({}, equipment, options),
  };
}

// ============================================================
// COLECTAREA RELAȚIILOR DIRECTE
// ============================================================

test("Colectează identificatorii relațiilor directe", () => {
  const result = collectEquipmentRelationIds([
    {
      custodianId: "E001",
      projectId: "P001",
      stockroomId: "G001",
    },
  ]);

  assert.deepEqual(structuredClone(result), {
    employeeIds: ["E001"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
  });
});

test("Elimină identificatorii duplicați", () => {
  const equipment = Array.from({ length: 100 }, () => ({
    custodianId: "E001",
    projectId: "P001",
    stockroomId: "G001",
  }));

  const result = collectEquipmentRelationIds(equipment);

  assert.equal(result.employeeIds.length, 1);
  assert.equal(result.projectIds.length, 1);
  assert.equal(result.stockroomIds.length, 1);
});

test("Normalizează identificatorii", () => {
  const result = collectEquipmentRelationIds([
    {
      custodianId: " E001 ",
      projectId: " P001 ",
      stockroomId: " G001 ",
    },
  ]);

  assert.deepEqual(structuredClone(result), {
    employeeIds: ["E001"],
    projectIds: ["P001"],
    stockroomIds: ["G001"],
  });
});

test("Ignoră identificatorii absenți sau goi", () => {
  const result = collectEquipmentRelationIds([
    {},
    {
      custodianId: "",
      projectId: null,
      stockroomId: "   ",
    },
  ]);

  assert.deepEqual(structuredClone(result), {
    employeeIds: [],
    projectIds: [],
    stockroomIds: [],
  });
});

test("Exclude responsabilul fictiv și proiectul său", () => {
  const result = collectEquipmentRelationIds([
    {
      custodianId: "E0000",
      projectId: "P001",
      stockroomId: "G001",
    },
  ]);

  assert.deepEqual(structuredClone(result), {
    employeeIds: [],
    projectIds: [],
    stockroomIds: ["G001"],
  });
});

test("Colectează gestiunea inclusiv pentru echipamentele atribuite", () => {
  const result = collectEquipmentRelationIds([
    {
      stockroomId: "G001",
      custodianId: "E001",
      stockStatus: "Atribuit",
    },
  ]);

  assert.deepEqual([...result.stockroomIds], ["G001"]);
});

// ============================================================
// COLECTAREA AMPLASĂRII
// ============================================================

test("Prioritizează amplasarea gestiunii", () => {
  const stockrooms = new Map([
    [
      "G001",
      {
        id: "G001",
        departmentId: "D002",
        locationId: "L002",
      },
    ],
  ]);

  const result = collectEquipmentPlacementIds(
    [
      {
        stockroomId: "G001",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    stockrooms,
  );

  assert.deepEqual([...result.departmentIds], ["D002"]);
  assert.deepEqual([...result.locationIds], ["L002"]);
});

test("Păstrează departamentul echipamentului fără gestiune", () => {
  const result = collectEquipmentPlacementIds(
    [
      {
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    new Map(),
  );

  assert.deepEqual([...result.departmentIds], ["D001"]);
  assert.deepEqual([...result.locationIds], []);
});

test("Păstrează separat departamentul proprietar", () => {
  const result = collectEquipmentPlacementIds(
    [
      {
        ownerDepartmentId: "D001",
        departmentId: "D002",
      },
    ],
    new Map(),
  );

  assert.deepEqual([...result.departmentIds].sort(), ["D001", "D002"]);
});

test("Nu dublează departamentul proprietar și operațional", () => {
  const result = collectEquipmentPlacementIds(
    [
      {
        ownerDepartmentId: "D001",
        departmentId: "D001",
      },
    ],
    new Map(),
  );

  assert.deepEqual([...result.departmentIds], ["D001"]);
});

test("Păstrează departamentul când gestiunea nu mai există", () => {
  const result = collectEquipmentPlacementIds(
    [
      {
        stockroomId: "UNKNOWN",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    new Map(),
  );

  assert.deepEqual([...result.departmentIds], ["D001"]);
  assert.deepEqual([...result.locationIds], []);
});

// ============================================================
// REZOLVAREA RELAȚIILOR
// ============================================================

test("O pagină goală nu execută interogări", async () => {
  const f = fixture();

  const result = await f.resolve([]);

  for (const calls of Object.values(f.calls)) {
    assert.equal(calls.length, 0);
  }

  for (const dictionary of Object.values(result)) {
    assert.equal(dictionary.size, 0);
  }
});

test("Echipamentele fără relații nu execută interogări", async () => {
  const f = fixture();

  await f.resolve([{ id: "TEST001" }]);

  for (const calls of Object.values(f.calls)) {
    assert.equal(calls.length, 0);
  }
});

test("Construiește dicționarele tuturor relațiilor", async () => {
  const f = fixture({
    employees: [{ id: "E001", name: "Angajat Test" }],
    projects: [{ id: "P001", name: "Proiect Test" }],
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune Test",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    departments: [{ id: "D001", name: "Departament Test" }],
    locations: [{ id: "L001", name: "Locație Test" }],
  });

  const result = await f.resolve([
    {
      id: "TEST001",
      custodianId: "E001",
      projectId: "P001",
    },
    {
      id: "TEST002",
      stockroomId: "G001",
    },
  ]);

  assert.equal(result.employees.get("E001"), "Angajat Test");
  assert.equal(result.projects.get("P001"), "Proiect Test");

  assert.equal(result.stockrooms.get("G001").name, "Gestiune Test");

  assert.equal(result.departments.get("D001"), "Departament Test");

  assert.equal(result.locations.get("L001"), "Locație Test");
});

// ============================================================
// PERMISIUNI
// ============================================================

test("Nu solicită angajații fără permisiune", async () => {
  const f = fixture({
    canViewEmployees: false,
  });

  const result = await f.resolve([
    {
      custodianId: "E001",
      projectId: "P001",
    },
  ]);

  assert.equal(f.calls.employees.length, 0);
  assert.equal(f.calls.projects.length, 1);
  assert.equal(result.employees.size, 0);
});

test("Nu solicită proiectele fără permisiune", async () => {
  const f = fixture({
    canViewProjects: false,
  });

  const result = await f.resolve([
    {
      custodianId: "E001",
      projectId: "P001",
    },
  ]);

  assert.equal(f.calls.projects.length, 0);
  assert.equal(f.calls.employees.length, 1);
  assert.equal(result.projects.size, 0);
});

test("Respectă simultan restricțiile pentru angajați și proiecte", async () => {
  const f = fixture({
    canViewEmployees: false,
    canViewProjects: false,
  });

  await f.resolve([
    {
      custodianId: "E001",
      projectId: "P001",
      stockroomId: "G001",
    },
  ]);

  assert.equal(f.calls.employees.length, 0);
  assert.equal(f.calls.projects.length, 0);
  assert.equal(f.calls.stockrooms.length, 1);
});

// ============================================================
// EFICIENȚA INTEROGĂRILOR
// ============================================================

test("100 de echipamente comune generează un singur apel per repository", async () => {
  const f = fixture({
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune IT",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
  });

  const equipment = Array.from({ length: 100 }, (_, index) => ({
    id: `TEST${index}`,
    custodianId: "E001",
    projectId: "P001",
    stockroomId: "G001",
    departmentId: "D001",
  }));

  await f.resolve(equipment);

  for (const calls of Object.values(f.calls)) {
    assert.equal(calls.length, 1);
    assert.equal(calls[0].length, 1);
  }
});

test("Încarcă exclusiv entitățile paginii curente", async () => {
  const f = fixture({
    employees: [
      { id: "E001", name: "Angajat A" },
      { id: "E002", name: "Angajat B" },
      { id: "E003", name: "Angajat C" },
    ],
  });

  const result = await f.resolve([{ custodianId: "E002" }]);

  assert.deepEqual(f.calls.employees[0], ["E002"]);
  assert.equal(result.employees.size, 1);
  assert.equal(result.employees.has("E001"), false);
  assert.equal(result.employees.has("E003"), false);
});

test("Rezolvă amplasarea după încărcarea gestiunii", async () => {
  const f = fixture({
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune Test",
        departmentId: "D002",
        locationId: "L002",
      },
    ],
  });

  await f.resolve([
    {
      stockroomId: "G001",
      ownerDepartmentId: "D001",
      departmentId: "D003",
      locationId: "L003",
    },
  ]);

  assert.deepEqual([...f.calls.departments[0]].sort(), ["D001", "D002"]);

  assert.deepEqual(f.calls.locations[0], ["L002"]);
});

// ============================================================
// ÎNCĂRCAREA SELECTIVĂ A LOCAȚIILOR
// ============================================================

test("Nu interoghează locațiile pentru inventarul paginat", async () => {
  const f = fixture({
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune IT",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    locations: [{ id: "L001", name: "Depozit central" }],
  });

  const result = await f.resolve([{ id: "CIT0001", stockroomId: "G001" }], {
    includeLocations: false,
  });

  // Repository-ul locațiilor nu trebuie apelat.
  assert.equal(f.calls.locations.length, 0);
  assert.equal(result.locations.size, 0);

  // Gestiunea trebuie încărcată în continuare.
  assert.equal(result.stockrooms.get("G001").name, "Gestiune IT");
});

test("Încarcă locația gestiunii pentru fișa individuală", async () => {
  const f = fixture({
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune IT",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    locations: [{ id: "L001", name: "Depozit central" }],
  });

  const result = await f.resolve([{ id: "CIT0001", stockroomId: "G001" }], {
    includeLocations: true,
  });

  assert.equal(f.calls.locations.length, 1);
  assert.deepEqual(f.calls.locations[0], ["L001"]);
  assert.equal(result.locations.get("L001"), "Depozit central");
});

test("Dezactivarea locațiilor păstrează celelalte relații", async () => {
  const f = fixture({
    employees: [{ id: "E001", name: "Angajat Test" }],
    projects: [{ id: "P001", name: "Proiect Test" }],
    departments: [{ id: "D001", name: "IT" }],
    stockrooms: [
      {
        id: "G001",
        name: "Gestiune IT",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
  });

  const result = await f.resolve(
    [
      {
        id: "CIT0001",
        stockroomId: "G001",
        custodianId: "E001",
        projectId: "P001",
        ownerDepartmentId: "D001",
      },
    ],
    { includeLocations: false },
  );

  assert.equal(result.employees.get("E001"), "Angajat Test");
  assert.equal(result.projects.get("P001"), "Proiect Test");
  assert.equal(result.departments.get("D001"), "IT");
  assert.equal(result.stockrooms.get("G001").name, "Gestiune IT");

  assert.equal(f.calls.locations.length, 0);
  assert.equal(result.locations.size, 0);
});

test("Nu interoghează locațiile când lista este goală", async () => {
  const f = fixture();

  const result = await f.resolve([], {
    includeLocations: true,
  });

  assert.equal(f.calls.locations.length, 0);
  assert.equal(result.locations.size, 0);
});

test("Încarcă o singură dată locația comună mai multor gestiuni", async () => {
  const f = fixture({
    stockrooms: [
      {
        id: "G001",
        name: "Echipamente IT",
        departmentId: "D001",
        locationId: "L001",
      },
      {
        id: "G002",
        name: "Tablete",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
    locations: [{ id: "L001", name: "Depozit central" }],
  });

  const result = await f.resolve(
    [
      { id: "CIT0001", stockroomId: "G001" },
      { id: "CTB0001", stockroomId: "G002" },
    ],
    { includeLocations: true },
  );

  // Evităm solicitarea duplicată a aceleiași locații.
  assert.equal(f.calls.locations.length, 1);
  assert.deepEqual(f.calls.locations[0], ["L001"]);
  assert.equal(result.locations.size, 1);
});

test("Nu colectează locațiile pentru inventarul paginat", () => {
  const stockrooms = new Map([
    [
      "G001",
      {
        id: "G001",
        departmentId: "D001",
        locationId: "L001",
      },
    ],
  ]);

  const result = collectEquipmentPlacementIds(
    [
      {
        stockroomId: "G001",
        ownerDepartmentId: "D001",
      },
    ],
    stockrooms,
    false,
  );

  // Departamentele rămân disponibile.
  assert.deepEqual([...result.departmentIds], ["D001"]);

  // Locațiile nu sunt colectate.
  assert.deepEqual([...result.locationIds], []);
});
