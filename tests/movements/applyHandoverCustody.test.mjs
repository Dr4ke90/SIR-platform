import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

import {
  createActiveSession,
  createInactiveSession,
  createEmployee,
  createProject,
  createStockroom,
} from "../fixtures/movementParticipantFixtures.mjs";

// ============================================================
// CONFIGURAREA SCENARIILOR DE TEST
// ============================================================

const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const { MovementError } = movementError;

// Construim un document cu două echipamente
// având moduri diferite de alocare.
function createScenario() {
  const stockroom = createStockroom();
  const employee = createEmployee();
  const project = createProject();

  const equipment = [
    createEquipment({
      id: "CIT0001",
      stockroomId: stockroom.id,
    }),
    createEquipment({
      id: "CIT0002",
      stockroomId: stockroom.id,
    }),
  ];

  const document = {
    id: "P0001",
    type: "handover",
    operationId: "operation-test-001",
    createdBy: "U0001",
    date: new Date("2026-01-15T10:00:00.000Z"),

    source: {
      stockroomId: stockroom.id,
    },

    destination: {
      employeeId: employee.id,
      projectId: project.id,
    },

    items: [
      {
        equipmentId: equipment[0].id,
        assignmentMode: "mobile",
        snapshot: {
          stockroomId: stockroom.id,
          stockroomName: stockroom.name,
        },
      },
      {
        equipmentId: equipment[1].id,
        assignmentMode: "fixed",
        snapshot: {
          stockroomId: stockroom.id,
          stockroomName: stockroom.name,
        },
      },
    ],
  };

  return {
    document,
    equipment,
    session: createActiveSession(),
  };
}

// Simulăm dependențele serviciului pentru a controla
// rezultatul fiecărei operațiuni.
function createService({
  failBuildAt = null,
  failRecordAt = null,
  recordResult = {
    matchedCount: 1,
    modifiedCount: 1,
  },
  recordError = null,
  persisted = true,
  persistenceError = null,
  logError = null,
} = {}) {
  const calls = {
    build: [],
    record: [],
    verify: [],
    logs: [],
    order: [],
  };

  const service = loadModule(
    "src/features/movements/server/services/applyHandoverCustody.service.ts",
    {
      "@/features/movements/server/errors/MovementError": movementError,

      "@/features/movements/server/builders/buildHandoverCustodyChange": {
        buildHandoverCustodyChange(equipment, item, document) {
          const index = calls.build.length;

          calls.build.push({ equipment, item, document });
          calls.order.push("build");

          if (failBuildAt === index) {
            throw new MovementError("Modificare invalidă.", 409, "items");
          }

          return {
            values: {
              stockStatus: "Atribuit",
              assignmentMode: item.assignmentMode,
              custodianId: document.destination.employeeId,
              projectId: document.destination.projectId,
              updatedBy: document.createdBy,
            },

            event: {
              action: "Predare",
              operationId: document.operationId,
              documentId: document.id,
            },

            log: {
              operationId: document.operationId,
              entityType: "equipment",
              entityId: equipment.id,
              userId: document.createdBy,
              changes: [
                {
                  field: "stockStatus",
                  oldValue: "Disponibil",
                  newValue: "Atribuit",
                },
              ],
            },
          };
        },
      },

      "@/features/equipment/server/repositories/equipmentCustodyRepo": {
        async record(id, values, event, session, documentId) {
          const index = calls.record.length;

          calls.record.push({
            id,
            values,
            event,
            session,
            documentId,
          });

          calls.order.push("record");

          if (failRecordAt === index) {
            if (recordError) {
              throw recordError;
            }

            return recordResult;
          }

          return {
            matchedCount: 1,
            modifiedCount: 1,
          };
        },

        async verifyHandoverPersistence(...args) {
          calls.verify.push(args);
          calls.order.push("verify");

          if (persistenceError) {
            throw persistenceError;
          }

          return typeof persisted === "function"
            ? persisted(...args)
            : persisted;
        },
      },

      "@/features/logs/server/service/changeLogService": {
        async logManyChanges(logs, session) {
          calls.logs.push({ logs, session });
          calls.order.push("logs");

          if (logError) {
            throw logError;
          }
        },
      },
    },
  );

  return {
    ...service,
    calls,
  };
}

// Verificăm erorile generate de serviciul de custodie.
async function expectMovementError(callback, status, field) {
  await assert.rejects(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, status);

    if (field) {
      assert.equal(error.field, field);
    }

    return true;
  });
}

// ============================================================
// ACTUALIZAREA CUSTODIEI
// ============================================================

test("Actualizează toate echipamentele din document", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.build.length, 2);
  assert.equal(service.calls.record.length, 2);
  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.logs.length, 1);
});

test("Construiește întregul lot înainte de prima scriere", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.deepEqual(service.calls.order, [
    "build",
    "build",
    "record",
    "record",
    "verify",
    "logs",
  ]);
});

test("Păstrează ordinea echipamentelor din document", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.record[0].id, "CIT0001");
  assert.equal(service.calls.record[1].id, "CIT0002");
});

test("Transmite alocarea individuală a fiecărui echipament", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.record[0].values.assignmentMode, "mobile");

  assert.equal(service.calls.record[1].values.assignmentMode, "fixed");
});

test("Asociază procesul-verbal fiecărui echipament", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  for (const call of service.calls.record) {
    assert.equal(call.documentId, document.id);
    assert.equal(call.event.documentId, document.id);
    assert.equal(call.event.operationId, document.operationId);
  }
});

// ============================================================
// TRANZACȚIE
// ============================================================

test("Respinge actualizarea fără tranzacție activă", async () => {
  const service = createService();
  const { document, equipment } = createScenario();

  await expectMovementError(
    () =>
      service.applyHandoverCustody(
        document,
        equipment,
        createInactiveSession(),
      ),
    500,
  );

  assert.equal(service.calls.order.length, 0);
});

test("Utilizează aceeași sesiune pentru toate operațiunile", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  for (const call of service.calls.record) {
    assert.equal(call.session, session);
  }

  assert.equal(service.calls.verify[0][7], session);
  assert.equal(service.calls.logs[0].session, session);
});

// ============================================================
// VALIDAREA LOTULUI
// ============================================================

test("Respinge o listă goală de echipamente", async () => {
  const service = createService();
  const { document, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, [], session),
    409,
    "items",
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge numărul diferit de articole și echipamente", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, [equipment[0]], session),
    409,
    "items",
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge echipamentele duplicate", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () =>
      service.applyHandoverCustody(
        document,
        [equipment[0], equipment[0]],
        session,
      ),
    409,
    "items",
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge documentul fără proiect", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  document.destination.projectId = null;

  await expectMovementError(
    () => service.applyHandoverCustody(document, equipment, session),
    400,
    "destination.projectId",
  );

  assert.equal(service.calls.record.length, 0);
});

test("Nu efectuează scrieri dacă ultimul articol este invalid", async () => {
  const service = createService({
    failBuildAt: 1,
  });

  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, equipment, session),
    409,
    "items",
  );

  assert.equal(service.calls.build.length, 2);
  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

// ============================================================
// ERORI DE PERSISTENȚĂ
// ============================================================

test("Respinge actualizarea unui echipament inexistent", async () => {
  const service = createService({
    failRecordAt: 0,
    recordResult: {
      matchedCount: 0,
      modifiedCount: 0,
    },
  });

  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, equipment, session),
    409,
    "items",
  );

  assert.equal(service.calls.record.length, 1);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge un echipament care nu a fost modificat", async () => {
  const service = createService({
    failRecordAt: 0,
    recordResult: {
      matchedCount: 1,
      modifiedCount: 0,
    },
  });

  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, equipment, session),
    409,
    "items",
  );

  assert.equal(service.calls.verify.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Oprește procesarea dacă a doua actualizare eșuează", async () => {
  const error = new Error("Eroare simulată de actualizare");

  const service = createService({
    failRecordAt: 1,
    recordError: error,
  });

  const { document, equipment, session } = createScenario();

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    (received) => received === error,
  );

  assert.equal(service.calls.record.length, 2);
  assert.equal(service.calls.verify.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Nu înregistrează loguri dacă persistența este incompletă", async () => {
  const service = createService({
    persisted: false,
  });

  const { document, equipment, session } = createScenario();

  await expectMovementError(
    () => service.applyHandoverCustody(document, equipment, session),
    409,
    "items",
  );

  assert.equal(service.calls.record.length, 2);
  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.logs.length, 0);
});

test("Propagă erorile verificării persistenței", async () => {
  const error = new Error("Verificare eșuată");

  const service = createService({
    persistenceError: error,
  });

  const { document, equipment, session } = createScenario();

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    (received) => received === error,
  );

  assert.equal(service.calls.logs.length, 0);
});

// ============================================================
// LOGURI CENTRALIZATE
// ============================================================

test("Salvează toate logurile într-un singur apel", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.logs.length, 1);

  const { logs } = service.calls.logs[0];

  assert.equal(logs.length, 2);
  assert.equal(logs[0].entityId, equipment[0].id);
  assert.equal(logs[1].entityId, equipment[1].id);

  for (const log of logs) {
    assert.equal(log.operationId, document.operationId);
    assert.equal(log.userId, document.createdBy);
  }
});

test("Propagă eroarea de salvare a logurilor", async () => {
  const error = new Error("Salvarea logurilor a eșuat");

  const service = createService({
    logError: error,
  });

  const { document, equipment, session } = createScenario();

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    (received) => received === error,
  );

  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.logs.length, 1);
});

test("Nu modifică documentul și echipamentele originale", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  const originalDocument = structuredClone(document);
  const originalEquipment = structuredClone(equipment);

  await service.applyHandoverCustody(document, equipment, session);

  assert.deepEqual(document, originalDocument);
  assert.deepEqual(equipment, originalEquipment);
});

// ============================================================
// PREDAREA ECHIPAMENTELOR DIN GESTIUNI MULTIPLE
// ============================================================

test("Verifică separat fiecare gestiune implicată în predare", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  // Asociem al doilea echipament unei alte gestiuni.
  equipment[1].stockroomId = "G002";
  document.items[1].snapshot.stockroomId = "G002";
  document.items[1].snapshot.stockroomName = "Tablete";

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.record.length, 2);
  assert.equal(service.calls.verify.length, 2);
  assert.equal(service.calls.logs.length, 1);
});

test("Grupează corect articolele după gestiune", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  equipment[0].stockroomId = "G001";
  equipment[1].stockroomId = "G002";

  document.items[0].snapshot.stockroomId = "G001";
  document.items[1].snapshot.stockroomId = "G002";

  await service.applyHandoverCustody(document, equipment, session);

  const first = service.calls.verify[0];
  const second = service.calls.verify[1];

  assert.equal(first[1], "G001");
  assert.equal(second[1], "G002");

  assert.equal(first[0].length, 1);
  assert.equal(second[0].length, 1);

  assert.equal(first[0][0].equipmentId, equipment[0].id);
  assert.equal(second[0][0].equipmentId, equipment[1].id);
});

test("Folosește aceeași sesiune pentru toate gestiunile", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  equipment[1].stockroomId = "G002";
  document.items[1].snapshot.stockroomId = "G002";

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.verify.length, 2);

  for (const verification of service.calls.verify) {
    assert.equal(verification[7], session);
  }
});

test("Verifică o singură dată echipamentele aceleiași gestiuni", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  await service.applyHandoverCustody(document, equipment, session);

  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.verify[0][0].length, 2);
});

test("Respinge predarea dacă a doua gestiune nu este confirmată", async () => {
  const service = createService({
    persisted: (_items, stockroomId) => stockroomId !== "G002",
  });

  const { document, equipment, session } = createScenario();

  equipment[0].stockroomId = "G001";
  equipment[1].stockroomId = "G002";

  document.items[0].snapshot.stockroomId = "G001";
  document.items[1].snapshot.stockroomId = "G002";

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    /Modificările de custodie nu au fost salvate integral/,
  );

  assert.equal(service.calls.verify.length, 2);

  // Logurile nu trebuie înregistrate dacă o verificare eșuează.
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge lipsa gestiunii înainte de prima scriere", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  document.items[1].snapshot.stockroomId = null;

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    /Gestiunea echipamentului lipsește/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.verify.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge gestiunea formată exclusiv din spații", async () => {
  const service = createService();
  const { document, equipment, session } = createScenario();

  document.items[0].snapshot.stockroomId = "   ";

  await assert.rejects(
    () => service.applyHandoverCustody(document, equipment, session),
    /Gestiunea echipamentului lipsește/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});
