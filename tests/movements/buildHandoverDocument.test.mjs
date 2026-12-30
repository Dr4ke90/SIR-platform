import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createAdminActor,
  createActiveSession,
  createEmployee,
  createProject,
  createStockroom,
} from "../fixtures/movementParticipantFixtures.mjs";

import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

// ============================================================
// CONFIGURAREA SCENARIILOR DE TEST
// ============================================================

const operationId = "operation-test-001";

function createActor() {
  return createAdminActor({
    name: "Operator Test",
  });
}

function createInput() {
  return {
    type: "handover",

    source: {
      stockroomId: createStockroom().id,
    },

    destination: {
      employeeId: createEmployee().id,
      projectId: createProject().id,
    },

    items: [
      {
        equipmentId: createEquipment().id,
        condition: "Bun",
        assignmentMode: "mobile",
      },
    ],

    notes: "Observație generală",
  };
}

// Simulăm rezultatul serviciului de pregătire a predării.
function createPreparedHandover() {
  const equipment = createEquipment();
  const employee = createEmployee();
  const project = createProject();
  const stockroom = createStockroom();

  return {
    document: {
      type: "handover",

      source: {
        kind: "stockroom",
        stockroomId: stockroom.id,
        managerId: stockroom.managerId,
        snapshot: {
          stockroomName: stockroom.name,
          managerName: "Gestionar Test",
        },
      },

      destination: {
        kind: "employee",
        employeeId: employee.id,
        projectId: project.id,
        snapshot: {
          employeeName: employee.name,
          projectName: project.name,
        },
      },

      items: [
        {
          equipmentId: equipment.id,
          condition: "Bun",
          assignmentMode: "mobile",

          snapshot: {
            type: equipment.type,
            category: equipment.category,
            model: equipment.model,
            series: equipment.series,
            config: equipment.config,
            assignmentMode: null,
          },
        },
      ],

      notes: "Observație generală",
    },

    equipment: [equipment],
  };
}

// Încărcăm serviciul fără conexiune la MongoDB.
function createService({
  documentId = "P0001",
  prepareError = null,
  allocationError = null,
} = {}) {
  const prepared = createPreparedHandover();

  const calls = {
    prepare: [],
    allocate: [],
    order: [],
  };

  const service = loadModule(
    "src/features/movements/server/services/buildHandoverDocument.service.ts",
    {
      "@/features/movements/server/services/prepareHandover.service": {
        async prepareHandover(input, actor, session) {
          calls.prepare.push({ input, actor, session });
          calls.order.push("prepare");

          if (prepareError) {
            throw prepareError;
          }

          return prepared;
        },
      },

      "@/features/movements/server/services/movementNumbering.service": {
        async allocateMovementId(type, session) {
          calls.allocate.push({ type, session });
          calls.order.push("allocate");

          if (allocationError) {
            throw allocationError;
          }

          return documentId;
        },
      },
    },
  );

  return {
    ...service,
    prepared,
    calls,
  };
}

// ============================================================
// CONSTRUIREA DOCUMENTULUI
// ============================================================

test("Construiește documentul complet de predare", async () => {
  const service = createService();

  const { document } = await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.equal(document.id, "P0001");
  assert.equal(document.type, "handover");
  assert.equal(document.operationId, operationId);
  assert.equal(document.updatedBy, null);
  assert.equal(document.notes, "Observație generală");
  assert.equal(document.items.length, 1);
});

test("Utilizează numărul definitiv furnizat de contor", async () => {
  const service = createService({
    documentId: "P0587",
  });

  const { document } = await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.equal(document.id, "P0587");
  assert.equal(service.calls.allocate.length, 1);
  assert.equal(service.calls.allocate[0].type, "handover");
});

test("Identifică operatorul din sesiunea verificată", async () => {
  const service = createService();
  const actor = createActor();

  const { document } = await service.buildHandoverDocument(
    createInput(),
    actor,
    operationId,
    createActiveSession(),
  );

  assert.equal(document.createdBy, actor.id);
  assert.equal(document.createdByName, actor.name);
});

test("Ignoră proprietățile administrative transmise de client", async () => {
  const service = createService();
  const actor = createActor();

  const input = {
    ...createInput(),
    id: "P9999",
    createdBy: "U9999",
    createdByName: "Operator fals",
    operationId: "operation-false",
  };

  const { document } = await service.buildHandoverDocument(
    input,
    actor,
    operationId,
    createActiveSession(),
  );

  assert.equal(document.id, "P0001");
  assert.equal(document.createdBy, actor.id);
  assert.equal(document.createdByName, actor.name);
  assert.equal(document.operationId, operationId);
});

test("Utilizează aceeași dată pentru marcajele inițiale", async () => {
  const service = createService();

  const { document } = await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.ok(Number.isFinite(document.date.getTime()));

  assert.equal(document.createdAt.getTime(), document.date.getTime());

  assert.equal(document.updatedAt.getTime(), document.date.getTime());
});

test("Păstrează participanții și articolele pregătite", async () => {
  const service = createService();

  const { document } = await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  const prepared = service.prepared.document;

  assert.deepEqual(document.source, prepared.source);
  assert.deepEqual(document.destination, prepared.destination);
  assert.deepEqual(document.items, prepared.items);
});

test("Returnează echipamentele originale pentru actualizarea custodiei", async () => {
  const service = createService();

  const { equipment } = await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.deepEqual(equipment, service.prepared.equipment);
  assert.equal(equipment[0].stockStatus, "Disponibil");
});

// ============================================================
// TRANZACȚIE ȘI NUMEROTARE
// ============================================================

test("Pregătește documentul înainte de alocarea numărului", async () => {
  const service = createService();

  await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.deepEqual(service.calls.order, ["prepare", "allocate"]);
});

test("Utilizează aceeași sesiune pentru pregătire și numerotare", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.buildHandoverDocument(
    createInput(),
    createActor(),
    operationId,
    session,
  );

  assert.equal(service.calls.prepare.length, 1);
  assert.equal(service.calls.allocate.length, 1);

  assert.equal(service.calls.prepare[0].session, session);
  assert.equal(service.calls.allocate[0].session, session);
});

test("Nu alocă un număr dacă pregătirea predării eșuează", async () => {
  const error = new Error("Echipament neeligibil");

  const service = createService({
    prepareError: error,
  });

  await assert.rejects(
    () =>
      service.buildHandoverDocument(
        createInput(),
        createActor(),
        operationId,
        createActiveSession(),
      ),
    (received) => received === error,
  );

  assert.equal(service.calls.prepare.length, 1);
  assert.equal(service.calls.allocate.length, 0);
});

test("Propagă eroarea de alocare a numărului", async () => {
  const error = new Error("Contor indisponibil");

  const service = createService({
    allocationError: error,
  });

  await assert.rejects(
    () =>
      service.buildHandoverDocument(
        createInput(),
        createActor(),
        operationId,
        createActiveSession(),
      ),
    (received) => received === error,
  );

  assert.equal(service.calls.prepare.length, 1);
  assert.equal(service.calls.allocate.length, 1);
});

test("Nu modifică cererea originală", async () => {
  const service = createService();
  const input = createInput();
  const original = structuredClone(input);

  await service.buildHandoverDocument(
    input,
    createActor(),
    operationId,
    createActiveSession(),
  );

  assert.deepEqual(input, original);
});
