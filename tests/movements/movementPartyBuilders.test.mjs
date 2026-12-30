import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createEmployee,
  createManager,
  createProject,
  createDepartment,
  createLocation,
  createStockroom,
} from "../fixtures/movementParticipantFixtures.mjs";

// Încărcăm constructorii în contexte izolate.
const { buildEmployeeMovementParty } = loadModule(
  "src/features/movements/server/builders/buildEmployeeMovementParty.ts",
);

const { buildStockroomMovementParty } = loadModule(
  "src/features/movements/server/builders/buildStockroomMovementParty.ts",
);

// Construim o gestiune cu toate entitățile asociate.
function createResolvedStockroom() {
  const manager = createManager();
  const department = createDepartment();
  const location = createLocation();

  return {
    ...createStockroom(),
    managerId: manager.id,
    departmentId: department.id,
    locationId: location.id,
    manager,
    department,
    location,
  };
}

// ============================================================
// PARTICIPANT ANGAJAT
// ============================================================

test("Construiește corect participantul angajat", () => {
  const employee = createEmployee();
  const project = createProject();

  const result = buildEmployeeMovementParty(employee, project);

  assert.deepEqual(structuredClone(result), {
    kind: "employee",
    employeeId: employee.id,
    projectId: project.id,
    snapshot: {
      employeeName: employee.name,
      employeePosition: employee.position,
      projectName: project.name,
    },
  });
});

test("Permite un angajat fără funcție specificată", () => {
  const employee = createEmployee({
    position: undefined,
  });

  const result = buildEmployeeMovementParty(employee, createProject());

  assert.equal(result.snapshot.employeePosition, null);
});

test("Snapshot-ul angajatului păstrează informațiile originale", () => {
  const employee = createEmployee();
  const project = createProject();

  const result = buildEmployeeMovementParty(employee, project);
  const original = structuredClone(result);

  // Simulăm modificarea ulterioară a datelor.
  employee.name = "Angajat modificat";
  employee.position = "Funcție modificată";
  project.name = "Proiect modificat";

  assert.deepEqual(structuredClone(result), original);
});

test("Nu modifică angajatul și proiectul primite", () => {
  const employee = createEmployee();
  const project = createProject();

  const originalEmployee = structuredClone(employee);
  const originalProject = structuredClone(project);

  buildEmployeeMovementParty(employee, project);

  assert.deepEqual(employee, originalEmployee);
  assert.deepEqual(project, originalProject);
});

test("Nu copiază proprietățile suplimentare ale angajatului", () => {
  const result = buildEmployeeMovementParty(createEmployee(), createProject());

  assert.equal("email" in result.snapshot, false);
  assert.equal("telNo" in result.snapshot, false);
  assert.equal("eqList" in result.snapshot, false);
  assert.equal("projects" in result.snapshot, false);
  assert.equal("departmentId" in result, false);
  assert.equal("locationId" in result, false);
});

// ============================================================
// PARTICIPANT GESTIUNE
// ============================================================

test("Construiește corect participantul gestiune", () => {
  const stockroom = createResolvedStockroom();

  const result = buildStockroomMovementParty(stockroom);

  assert.deepEqual(structuredClone(result), {
    kind: "stockroom",
    stockroomId: stockroom.id,
    managerId: stockroom.managerId,
    departmentId: stockroom.departmentId,
    locationId: stockroom.locationId,
    snapshot: {
      stockroomName: stockroom.name,
      managerName: stockroom.manager.name,
      managerPosition: stockroom.manager.position,
      departmentName: stockroom.department.name,
      locationName: stockroom.location.name,
    },
  });
});

test("Permite un gestionar fără funcție specificată", () => {
  const stockroom = createResolvedStockroom();

  stockroom.manager.position = undefined;

  const result = buildStockroomMovementParty(stockroom);

  assert.equal(result.snapshot.managerPosition, null);
});

test("Snapshot-ul păstrează gestionarul original după înlocuire", () => {
  const stockroom = createResolvedStockroom();

  const result = buildStockroomMovementParty(stockroom);
  const original = structuredClone(result);

  // Simulăm schimbarea gestionarului.
  stockroom.managerId = "E9999";
  stockroom.manager.id = "E9999";
  stockroom.manager.name = "Gestionar nou";

  assert.deepEqual(structuredClone(result), original);
});

test("Snapshot-ul păstrează denumirile originale ale gestiunii", () => {
  const stockroom = createResolvedStockroom();

  const result = buildStockroomMovementParty(stockroom);
  const original = structuredClone(result);

  // Simulăm modificări organizaționale ulterioare.
  stockroom.name = "Gestiune modificată";
  stockroom.department.name = "Departament modificat";
  stockroom.location.name = "Locație modificată";

  assert.deepEqual(structuredClone(result), original);
});

test("Nu modifică gestiunea primită", () => {
  const stockroom = createResolvedStockroom();
  const original = structuredClone(stockroom);

  buildStockroomMovementParty(stockroom);

  assert.deepEqual(stockroom, original);
});

test("Nu copiază date suplimentare despre gestionar", () => {
  const result = buildStockroomMovementParty(createResolvedStockroom());

  assert.equal("email" in result.snapshot, false);
  assert.equal("telNo" in result.snapshot, false);
  assert.equal("manager" in result, false);
  assert.equal("projectId" in result, false);
});
