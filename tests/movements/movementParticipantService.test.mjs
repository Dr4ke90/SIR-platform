import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementParticipantService } from "../helpers/loadMovementParticipantService.mjs";

import {
  createEmployee,
  createInactiveEmployee,
  createManager,
  createLegacyReserve,
  createProject,
  createDepartment,
  createLocation,
  createStockroom,
  createAdminActor,
  createManagerActor,
  createUnauthorizedActor,
  createActiveSession,
  createInactiveSession,
  createParticipantFixtures,
} from "../fixtures/movementParticipantFixtures.mjs";

// Încărcăm serviciul cu un set complet de date sintetice.
function createService(overrides = {}) {
  return loadMovementParticipantService(createParticipantFixtures(overrides));
}

// Verificăm clasa erorii, codul HTTP și câmpul afectat.
async function expectMovementError(service, callback, status, field) {
  await assert.rejects(callback, (error) => {
    assert.ok(error instanceof service.MovementError);
    assert.equal(error.status, status);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// IDENTIFICAREA ANGAJAȚILOR
// ============================================================

test("Identifică un angajat activ", async () => {
  const service = createService();
  const session = createActiveSession();
  const employee = createEmployee();

  const result = await service.resolveEmployee(
    employee.id,
    "destination",
    session,
  );

  assert.equal(result.id, employee.id);
  assert.equal(result.name, employee.name);
  assert.equal(result.position, employee.position);
  assert.equal(result.status, employee.status);

  assert.deepEqual(result.projects, employee.projects);
});

test("Respinge un angajat inexistent", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () =>
      service.resolveEmployee("E9999", "destination", createActiveSession()),
    404,
    "destination.employeeId",
  );
});

test("Respinge înregistrarea istorică Rezervă", async () => {
  const service = createService({
    employees: [createLegacyReserve()],
  });

  await expectMovementError(
    service,
    () => service.resolveEmployee("E0000", "source", createActiveSession()),
    400,
    "source.employeeId",
  );

  assert.equal(service.calls.employees.length, 0);
});

test("Permite unui angajat inactiv să predea echipamente", async () => {
  const service = createService();
  const employee = createInactiveEmployee();

  const result = await service.resolveEmployee(
    employee.id,
    "source",
    createActiveSession(),
  );

  assert.equal(result.id, employee.id);
  assert.equal(result.status, "Inactiv");
});

test("Respinge atribuirea către un angajat inactiv", async () => {
  const service = createService();
  const employee = createInactiveEmployee();

  await expectMovementError(
    service,
    () =>
      service.resolveEmployee(
        employee.id,
        "destination",
        createActiveSession(),
      ),
    409,
    "destination.employeeId",
  );
});

test("Respinge atribuirea către un angajat cu status necunoscut", async () => {
  const service = createService({
    employees: [createEmployee({ status: "Necunoscut" })],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveEmployee("E0001", "destination", createActiveSession()),
    409,
    "destination.employeeId",
  );
});

test("Acceptă statusul Activ indiferent de litere și spații", async () => {
  const service = createService({
    employees: [createEmployee({ status: "  ACTIV  " })],
  });

  const result = await service.resolveEmployee(
    "E0001",
    "destination",
    createActiveSession(),
  );

  assert.equal(result.id, "E0001");
});

test("Exclude proprietățile inutile ale angajatului", async () => {
  const service = createService();

  const result = await service.resolveEmployee(
    "E0001",
    "destination",
    createActiveSession(),
  );

  assert.deepEqual(Object.keys(result).sort(), [
    "id",
    "name",
    "position",
    "projects",
    "status",
  ]);

  assert.equal(Object.hasOwn(result, "email"), false);
  assert.equal(Object.hasOwn(result, "telNo"), false);
  assert.equal(Object.hasOwn(result, "eqList"), false);
  assert.equal(Object.hasOwn(result, "createdBy"), false);
});

test("Folosește valori implicite pentru funcție și proiecte lipsă", async () => {
  const service = createService({
    employees: [
      createEmployee({
        position: undefined,
        projects: undefined,
      }),
    ],
  });

  const result = await service.resolveEmployee(
    "E0001",
    "source",
    createActiveSession(),
  );

  assert.equal(result.position, "");
  assert.equal(result.projects.length, 0);
});

// ============================================================
// IDENTIFICAREA PROIECTELOR
// ============================================================

test("Identifică un proiect existent", async () => {
  const service = createService();
  const project = createProject();

  const result = await service.resolveProject(
    project.id,
    "destination",
    createActiveSession(),
  );

  assert.deepEqual(structuredClone(result), {
    id: project.id,
    name: project.name,
    status: project.status,
  });
});

test("Respinge un proiect inexistent", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () => service.resolveProject("PJ9999", "source", createActiveSession()),
    404,
    "source.projectId",
  );
});

test("Exclude proprietățile inutile ale proiectului", async () => {
  const service = createService();

  const result = await service.resolveProject(
    "PJ0001",
    "destination",
    createActiveSession(),
  );

  assert.equal(Object.hasOwn(result, "team"), false);
  assert.equal(Object.hasOwn(result, "eqList"), false);
  assert.equal(Object.hasOwn(result, "rqList"), false);
  assert.equal(Object.hasOwn(result, "createdBy"), false);
});

// ============================================================
// IDENTIFICAREA DEPARTAMENTELOR
// ============================================================

test("Identifică un departament existent", async () => {
  const service = createService();
  const department = createDepartment();

  const result = await service.resolveDepartment(
    department.id,
    "destination",
    createActiveSession(),
  );

  assert.deepEqual(structuredClone(result), department);
});

test("Respinge un departament inexistent", async () => {
  const service = createService({
    departments: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveDepartment(
        "DEP9999",
        "destination",
        createActiveSession(),
      ),
    404,
    "destination.departmentId",
  );
});

// ============================================================
// IDENTIFICAREA LOCAȚIILOR
// ============================================================

test("Identifică o locație existentă", async () => {
  const service = createService();
  const location = createLocation();

  const result = await service.resolveLocation(
    location.id,
    "source",
    createActiveSession(),
  );

  assert.deepEqual(structuredClone(result), location);
});

test("Respinge o locație inexistentă", async () => {
  const service = createService({
    locations: [],
  });

  await expectMovementError(
    service,
    () => service.resolveLocation("LOC9999", "source", createActiveSession()),
    404,
    "source.locationId",
  );
});

// ============================================================
// IDENTIFICAREA GESTIUNILOR
// ============================================================

test("Administratorul poate identifica o gestiune", async () => {
  const service = createService();
  const stockroom = createStockroom();

  const result = await service.resolveStockroom(
    createAdminActor(),
    stockroom.id,
    "source",
    createActiveSession(),
  );

  assert.equal(result.id, stockroom.id);
  assert.equal(result.name, stockroom.name);
});

test("Gestionarul autorizat poate identifica propria gestiune", async () => {
  const service = createService();
  const stockroom = createStockroom();

  const result = await service.resolveStockroom(
    createManagerActor(),
    stockroom.id,
    "source",
    createActiveSession(),
  );

  assert.equal(result.id, stockroom.id);
});

test("Respinge accesul unui utilizator neautorizat", async () => {
  const service = createService();
  const stockroom = createStockroom();

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createUnauthorizedActor(),
        stockroom.id,
        "source",
        createActiveSession(),
      ),
    403,
    "source.stockroomId",
  );

  // Nu încărcăm datele asociate după refuzul accesului.
  assert.equal(service.calls.employees.length, 0);
  assert.equal(service.calls.departments.length, 0);
  assert.equal(service.calls.locations.length, 0);
});

test("Respinge o gestiune inexistentă", async () => {
  const service = createService({
    stockrooms: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createAdminActor(),
        "STK9999",
        "destination",
        createActiveSession(),
      ),
    403,
    "destination.stockroomId",
  );
});

test("Încarcă informațiile gestionarului", async () => {
  const service = createService();
  const stockroom = createStockroom();
  const manager = createManager();

  const result = await service.resolveStockroom(
    createAdminActor(),
    stockroom.id,
    "source",
    createActiveSession(),
  );

  assert.deepEqual(structuredClone(result.manager), {
    id: manager.id,
    name: manager.name,
    position: manager.position,
  });
});

test("Încarcă departamentul și locația gestiunii", async () => {
  const service = createService();
  const stockroom = createStockroom();

  const result = await service.resolveStockroom(
    createAdminActor(),
    stockroom.id,
    "source",
    createActiveSession(),
  );

  assert.deepEqual(structuredClone(result.department), createDepartment());

  assert.deepEqual(structuredClone(result.location), createLocation());
});

test("Respinge o gestiune cu gestionar inexistent", async () => {
  const stockroom = createStockroom({
    managerId: "E9999",
  });

  const service = createService({
    stockrooms: [stockroom],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createAdminActor(),
        stockroom.id,
        "source",
        createActiveSession(),
      ),
    409,
    "source.stockroomId",
  );
});

test("Respinge o gestiune care are Rezervă drept gestionar", async () => {
  const stockroom = createStockroom({
    managerId: "E0000",
  });

  const service = createService({
    stockrooms: [stockroom],
    employees: [createLegacyReserve()],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createAdminActor(),
        stockroom.id,
        "source",
        createActiveSession(),
      ),
    409,
    "source.stockroomId",
  );
});

test("Respinge o gestiune cu departament inexistent", async () => {
  const service = createService({
    departments: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createAdminActor(),
        createStockroom().id,
        "source",
        createActiveSession(),
      ),
    404,
    "source.departmentId",
  );
});

test("Respinge o gestiune cu locație inexistentă", async () => {
  const service = createService({
    locations: [],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveStockroom(
        createAdminActor(),
        createStockroom().id,
        "destination",
        createActiveSession(),
      ),
    404,
    "destination.locationId",
  );
});

test("Exclude contul autorizat și istoricul gestiunii", async () => {
  const service = createService();

  const result = await service.resolveStockroom(
    createAdminActor(),
    createStockroom().id,
    "source",
    createActiveSession(),
  );

  assert.equal(Object.hasOwn(result, "accountId"), false);
  assert.equal(Object.hasOwn(result, "history"), false);
  assert.equal(Object.hasOwn(result.manager, "email"), false);
  assert.equal(Object.hasOwn(result.manager, "eqList"), false);
});

// ============================================================
// TRANZACȚII MONGODB
// ============================================================

test("Respinge identificarea gestiunii fără tranzacție activă", async () => {
  const service = createService();

  await assert.rejects(
    () =>
      service.resolveStockroom(
        createAdminActor(),
        createStockroom().id,
        "source",
        createInactiveSession(),
      ),
    /tranzacție activă/,
  );

  assert.equal(service.calls.stockrooms.length, 0);
});

test("Transmite aceeași sesiune tuturor serviciilor gestiunii", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.resolveStockroom(
    createAdminActor(),
    createStockroom().id,
    "source",
    session,
  );

  assert.equal(service.calls.stockrooms[0].session, session);
  assert.equal(service.calls.employees[0].session, session);
  assert.equal(service.calls.departments[0].session, session);
  assert.equal(service.calls.locations[0].session, session);
});

test("Transmite sesiunea la identificarea angajatului", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.resolveEmployee("E0001", "source", session);

  assert.equal(service.calls.employees[0].session, session);
});

test("Transmite sesiunea la identificarea proiectului", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.resolveProject("PJ0001", "source", session);

  assert.equal(service.calls.projects[0].session, session);
});

// ============================================================
// PROPAGAREA ERORILOR TEHNICE
// ============================================================

const errorCases = [
  {
    method: "resolveEmployee",
    errorField: "employeeError",
    id: createEmployee().id,
  },
  {
    method: "resolveProject",
    errorField: "projectError",
    id: createProject().id,
  },
  {
    method: "resolveDepartment",
    errorField: "departmentError",
    id: createDepartment().id,
  },
  {
    method: "resolveLocation",
    errorField: "locationError",
    id: createLocation().id,
  },
];

for (const { method, errorField, id } of errorCases) {
  test(`${method} propagă erorile tehnice`, async () => {
    const error = new Error("Eroare tehnică simulată.");

    const service = createService({
      [errorField]: error,
    });

    await assert.rejects(
      () => service[method](id, "source", createActiveSession()),
      (receivedError) => receivedError === error,
    );
  });
}

test("resolveStockroom propagă erorile tehnice", async () => {
  const error = new Error("Eroare tehnică simulată.");

  const service = createService({
    stockroomError: error,
  });

  await assert.rejects(
    () =>
      service.resolveStockroom(
        createAdminActor(),
        createStockroom().id,
        "source",
        createActiveSession(),
      ),
    (receivedError) => receivedError === error,
  );
});

// ============================================================
// IDENTIFICAREA PRIMITORULUI ȘI A PROIECTULUI
// ============================================================

test("Acceptă un primitor asociat proiectului selectat", async () => {
  const service = createService();
  const employee = createEmployee();
  const project = createProject();
  const session = createActiveSession();

  const result = await service.resolveEmployeeDestination(
    {
      employeeId: employee.id,
      projectId: project.id,
    },
    session,
  );

  assert.equal(result.employee.id, employee.id);
  assert.equal(result.project.id, project.id);
});

test("Permite selectarea unui proiect dintre mai multe proiecte asociate", async () => {
  const employee = createEmployee({
    projects: ["PJ0001", "PJ0002", "PJ0003"],
  });

  const project = createProject({
    id: "PJ0002",
  });

  const service = createService({
    employees: [employee],
    projects: [project],
  });

  const result = await service.resolveEmployeeDestination(
    {
      employeeId: employee.id,
      projectId: project.id,
    },
    createActiveSession(),
  );

  assert.equal(result.employee.id, employee.id);
  assert.equal(result.project.id, "PJ0002");
});

test("Respinge un proiect neasociat primitorului", async () => {
  const employee = createEmployee({
    projects: ["PJ0002"],
  });

  const project = createProject();

  const service = createService({
    employees: [employee],
    projects: [project],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveEmployeeDestination(
        {
          employeeId: employee.id,
          projectId: project.id,
        },
        createActiveSession(),
      ),
    409,
    "destination.projectId",
  );
});

test("Respinge un primitor fără proiecte asociate", async () => {
  const employee = createEmployee({
    projects: [],
  });

  const service = createService({
    employees: [employee],
  });

  await expectMovementError(
    service,
    () =>
      service.resolveEmployeeDestination(
        {
          employeeId: employee.id,
          projectId: createProject().id,
        },
        createActiveSession(),
      ),
    409,
    "destination.projectId",
  );
});

test("Respinge un primitor inactiv înaintea citirii proiectului", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () =>
      service.resolveEmployeeDestination(
        {
          employeeId: createInactiveEmployee().id,
          projectId: createProject().id,
        },
        createActiveSession(),
      ),
    409,
    "destination.employeeId",
  );

  assert.equal(service.calls.projects.length, 0);
});

test("Respinge un primitor inexistent", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () =>
      service.resolveEmployeeDestination(
        {
          employeeId: "E9999",
          projectId: createProject().id,
        },
        createActiveSession(),
      ),
    404,
    "destination.employeeId",
  );
});

test("Respinge un proiect de destinație inexistent", async () => {
  const service = createService();

  await expectMovementError(
    service,
    () =>
      service.resolveEmployeeDestination(
        {
          employeeId: createEmployee().id,
          projectId: "PJ9999",
        },
        createActiveSession(),
      ),
    404,
    "destination.projectId",
  );
});

test("Identifică primitorul și proiectul în aceeași tranzacție", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.resolveEmployeeDestination(
    {
      employeeId: createEmployee().id,
      projectId: createProject().id,
    },
    session,
  );

  assert.equal(service.calls.employees.length, 1);
  assert.equal(service.calls.projects.length, 1);

  assert.equal(service.calls.employees[0].session, session);
  assert.equal(service.calls.projects[0].session, session);
});
