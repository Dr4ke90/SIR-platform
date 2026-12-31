import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { createAdminActor } from "../fixtures/movementParticipantFixtures.mjs";

import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

// ============================================================
// DATE SINTETICE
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
      stockroomId: "G001",
    },

    destination: {
      employeeId: "E0001",
      projectId: "PJ0001",
    },

    items: [
      {
        equipmentId: "CIT0001",
        assignmentMode: "mobile",
        condition: "Bun",
      },
    ],

    notes: "Observație test",
  };
}

// ============================================================
// SIMULAREA TRANZACȚIEI
// ============================================================

function createService({
  sessionError = null,
  buildError = null,
  saveError = null,
  custodyError = null,
  commitError = null,
  retry = false,
} = {}) {
  const calls = {
    operationIds: [],
    sessions: [],
    transactions: [],
    builds: [],
    saves: [],
    custody: [],
    commits: 0,
    aborts: 0,
    ended: 0,
    order: [],
  };

  let active = false;

  // Simulăm sesiunea MongoDB și ciclul tranzacției.
  const session = {
    inTransaction() {
      return active;
    },

    async withTransaction(callback) {
      calls.transactions.push(callback);

      const attempts = retry ? 2 : 1;

      for (let attempt = 0; attempt < attempts; attempt++) {
        active = true;
        calls.order.push("transaction");

        try {
          const result = await callback();

          // Simulăm anularea primei încercări
          // și reluarea automată a tranzacției.
          if (retry && attempt === 0) {
            calls.aborts++;
            calls.order.push("abort");
            continue;
          }

          if (commitError) {
            throw commitError;
          }

          calls.commits++;
          calls.order.push("commit");

          return result;
        } catch (error) {
          calls.aborts++;
          calls.order.push("abort");

          throw error;
        } finally {
          active = false;
        }
      }
    },

    async endSession() {
      calls.ended++;
      calls.order.push("endSession");
    },
  };

  const mongoose = {
    async startSession() {
      calls.sessions.push(session);
      calls.order.push("startSession");

      if (sessionError) {
        throw sessionError;
      }

      return session;
    },
  };

  // Încărcăm serviciul fără conexiune la MongoDB.
  const service = loadModule(
    "src/features/movements/server/services/createHandover.service.ts",
    {
      mongoose: {
        __esModule: true,
        default: mongoose,
      },

      "@/features/logs/server/service/changeLogService": {
        generateOperationId() {
          calls.operationIds.push(operationId);
          calls.order.push("operationId");

          return operationId;
        },
      },

      "@/features/movements/server/services/buildHandoverDocument.service": {
        async buildHandoverDocument(input, actor, id, currentSession) {
          calls.order.push("build");

          calls.builds.push({
            input,
            actor,
            operationId: id,
            session: currentSession,
          });

          assert.equal(currentSession.inTransaction(), true);

          if (buildError) {
            throw buildError;
          }

          const document = {
            ...input,
            id: "P0001",
            operationId: id,
            date: new Date("2026-01-15T10:00:00.000Z"),
            createdBy: actor.id,
            createdByName: actor.name,
          };

          return {
            document,
            equipment: [createEquipment()],
          };
        },
      },

      "@/features/movements/server/repositories/movement.repository": {
        async createMovement(document, currentSession) {
          calls.order.push("save");

          calls.saves.push({
            document,
            session: currentSession,
          });

          assert.equal(currentSession.inTransaction(), true);

          if (saveError) {
            throw saveError;
          }
        },
      },

      "@/features/movements/server/services/applyHandoverCustody.service": {
        async applyHandoverCustody(document, equipment, currentSession) {
          calls.order.push("custody");

          calls.custody.push({
            document,
            equipment,
            session: currentSession,
          });

          assert.equal(currentSession.inTransaction(), true);

          if (custodyError) {
            throw custodyError;
          }
        },
      },
    },
  );

  return {
    ...service,
    calls,
    session,
  };
}

// ============================================================
// SALVAREA DOCUMENTULUI
// ============================================================

test("Salvează cu succes procesul-verbal de predare", async () => {
  const service = createService();

  const result = await service.createHandover(createInput(), createActor());

  assert.equal(result.id, "P0001");
  assert.equal(result.type, "handover");
  assert.equal(result.operationId, operationId);
  assert.equal(result.equipmentCount, 1);

  assert.equal(service.calls.commits, 1);
  assert.equal(service.calls.aborts, 0);
});

test("Execută operațiunile în ordinea corectă", async () => {
  const service = createService();

  await service.createHandover(createInput(), createActor());

  assert.deepEqual(service.calls.order, [
    "operationId",
    "startSession",
    "transaction",
    "build",
    "save",
    "custody",
    "commit",
    "endSession",
  ]);
});

test("Generează un singur identificator al operațiunii", async () => {
  const service = createService();

  await service.createHandover(createInput(), createActor());

  assert.equal(service.calls.operationIds.length, 1);

  assert.equal(service.calls.builds[0].operationId, operationId);

  assert.equal(service.calls.saves[0].document.operationId, operationId);
});

test("Utilizează aceeași sesiune pentru toate operațiunile", async () => {
  const service = createService();

  await service.createHandover(createInput(), createActor());

  assert.equal(service.calls.sessions.length, 1);
  assert.equal(service.calls.transactions.length, 1);

  assert.equal(service.calls.builds[0].session, service.session);
  assert.equal(service.calls.saves[0].session, service.session);
  assert.equal(service.calls.custody[0].session, service.session);
});

test("Transmite același document către repository și custodie", async () => {
  const service = createService();

  await service.createHandover(createInput(), createActor());

  assert.equal(
    service.calls.saves[0].document,
    service.calls.custody[0].document,
  );
});

test("Returnează exclusiv proprietățile publice necesare", async () => {
  const service = createService();

  const result = await service.createHandover(createInput(), createActor());

  assert.deepEqual(Object.keys(result).sort(), [
    "date",
    "equipmentCount",
    "id",
    "operationId",
    "type",
  ]);
});

test("Închide sesiunea după salvarea cu succes", async () => {
  const service = createService();

  await service.createHandover(createInput(), createActor());

  assert.equal(service.calls.ended, 1);
  assert.equal(service.session.inTransaction(), false);
});

// ============================================================
// ERORI ȘI ANULAREA TRANZACȚIEI
// ============================================================

test("Propagă eroarea de deschidere a sesiunii", async () => {
  const error = new Error("Sesiune indisponibilă");

  const service = createService({
    sessionError: error,
  });

  await assert.rejects(
    () => service.createHandover(createInput(), createActor()),
    (received) => received === error,
  );

  assert.equal(service.calls.transactions.length, 0);
  assert.equal(service.calls.ended, 0);
});

test("Anulează tranzacția dacă pregătirea documentului eșuează", async () => {
  const error = new Error("Document invalid");

  const service = createService({
    buildError: error,
  });

  await assert.rejects(
    () => service.createHandover(createInput(), createActor()),
    (received) => received === error,
  );

  assert.equal(service.calls.saves.length, 0);
  assert.equal(service.calls.custody.length, 0);
  assert.equal(service.calls.commits, 0);
  assert.equal(service.calls.aborts, 1);
  assert.equal(service.calls.ended, 1);
});

test("Nu actualizează custodia dacă salvarea documentului eșuează", async () => {
  const error = new Error("Salvare document eșuată");

  const service = createService({
    saveError: error,
  });

  await assert.rejects(
    () => service.createHandover(createInput(), createActor()),
    (received) => received === error,
  );

  assert.equal(service.calls.saves.length, 1);
  assert.equal(service.calls.custody.length, 0);
  assert.equal(service.calls.commits, 0);
  assert.equal(service.calls.aborts, 1);
  assert.equal(service.calls.ended, 1);
});

test("Anulează tranzacția dacă actualizarea custodiei eșuează", async () => {
  const error = new Error("Actualizare custodie eșuată");

  const service = createService({
    custodyError: error,
  });

  await assert.rejects(
    () => service.createHandover(createInput(), createActor()),
    (received) => received === error,
  );

  assert.equal(service.calls.saves.length, 1);
  assert.equal(service.calls.custody.length, 1);
  assert.equal(service.calls.commits, 0);
  assert.equal(service.calls.aborts, 1);
  assert.equal(service.calls.ended, 1);
});

test("Propagă eroarea de confirmare a tranzacției", async () => {
  const error = new Error("Confirmare eșuată");

  const service = createService({
    commitError: error,
  });

  await assert.rejects(
    () => service.createHandover(createInput(), createActor()),
    (received) => received === error,
  );

  assert.equal(service.calls.commits, 0);
  assert.equal(service.calls.ended, 1);
});

// ============================================================
// RELUAREA TRANZACȚIEI
// ============================================================

test("Păstrează același operationId la reluarea tranzacției", async () => {
  const service = createService({
    retry: true,
  });

  const result = await service.createHandover(createInput(), createActor());

  assert.equal(service.calls.operationIds.length, 1);
  assert.equal(service.calls.builds.length, 2);

  assert.equal(
    service.calls.builds[0].operationId,
    service.calls.builds[1].operationId,
  );

  assert.equal(result.operationId, operationId);
});

test("Confirmă o singură dată tranzacția reluată", async () => {
  const service = createService({
    retry: true,
  });

  await service.createHandover(createInput(), createActor());

  assert.equal(service.calls.aborts, 1);
  assert.equal(service.calls.commits, 1);
  assert.equal(service.calls.ended, 1);
});

test("Nu modifică cererea originală", async () => {
  const service = createService();
  const input = createInput();
  const original = structuredClone(input);

  await service.createHandover(input, createActor());

  assert.deepEqual(input, original);
});
