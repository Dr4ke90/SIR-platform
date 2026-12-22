import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createAdminActor,
  createManagerActor,
} from "../fixtures/movementParticipantFixtures.mjs";

// Simulăm erorile operaționale din modulul gestiunilor.
class StockError extends Error {}

// Încărcăm configurația reală a permisiunilor.
const policy = loadModule("src/features/permissions/policy.ts");

// Construim o cerere HTTP validă.
function createRequest(body = {}) {
  return new Request("http://localhost/api/it/equipment/assignment-mode", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      equipmentIds: ["CIT0001", "CIT0002"],
      assignmentMode: "mobile",
      reason: "Clasificare inițială",
      ...body,
    }),
  });
}

// ============================================================
// CONFIGURAREA MEDIULUI DE TESTARE
// ============================================================

function setup({
  actor = createAdminActor(),
  permissionResponse,
  serviceError,
  sessionError,
  commitError,
} = {}) {
  // Memorăm operațiunile executate de endpoint.
  const calls = {
    permissions: [],
    service: [],
    startSession: 0,
    transactions: 0,
    commits: 0,
    rejectedTransactions: 0,
    endSession: 0,
    forbidden: 0,
    order: [],
  };

  let transactionActive = false;

  // Simulăm comportamentul unei sesiuni MongoDB.
  const session = {
    inTransaction() {
      return transactionActive;
    },

    async withTransaction(callback) {
      calls.transactions++;
      calls.order.push("transaction");

      transactionActive = true;

      try {
        const result = await callback();

        if (commitError) {
          throw commitError;
        }

        calls.commits++;
        calls.order.push("commit");

        return result;
      } catch (error) {
        calls.rejectedTransactions++;
        calls.order.push("rejected");

        throw error;
      } finally {
        transactionActive = false;
      }
    },

    async endSession() {
      calls.endSession++;
      calls.order.push("endSession");
    },
  };

  // Încărcăm endpoint-ul real cu dependențe simulate.
  const { POST } = loadModule(
    "src/app/api/it/equipment/assignment-mode/route.ts",
    {
      mongoose: {
        default: {
          async startSession() {
            calls.startSession++;
            calls.order.push("startSession");

            if (sessionError) {
              throw sessionError;
            }

            return session;
          },
        },
      },

      "@/features/permissions/policy": policy,

      "@/features/permissions/server/requirePermission": {
        async requirePermission(resources, action) {
          calls.permissions.push({
            resources,
            action,
          });

          calls.order.push("permission");

          return permissionResponse ?? actor;
        },

        forbidden() {
          calls.forbidden++;

          return Response.json({ error: "Acces interzis." }, { status: 403 });
        },
      },

      "@/features/stockrooms/server/services/stockroomService": {
        StockError,
      },

      "@/features/equipment/server/services/setAssignmentModeService": {
        async setAssignmentMode(user, body, currentSession) {
          calls.order.push("service");

          calls.service.push({
            user,
            body,
            session: currentSession,
            transactionActive: currentSession.inTransaction(),
          });

          if (serviceError) {
            throw serviceError;
          }

          return {
            success: true,
            updatedCount: body.equipmentIds.length,
          };
        },
      },
    },
  );

  return {
    POST,
    calls,
    session,
    actor,
  };
}

// ============================================================
// AUTENTIFICARE ȘI AUTORIZARE
// ============================================================

test("Respinge utilizatorul neautentificat", async () => {
  const f = setup({
    permissionResponse: Response.json(
      { error: "Neautentificat." },
      { status: 401 },
    ),
  });

  const response = await f.POST(createRequest());

  assert.equal(response.status, 401);
  assert.equal(f.calls.startSession, 0);
  assert.equal(f.calls.service.length, 0);
});

test("Respinge utilizatorul fără permisiune de editare", async () => {
  const f = setup({
    permissionResponse: Response.json(
      { error: "Acces interzis." },
      { status: 403 },
    ),
  });

  const response = await f.POST(createRequest());

  assert.equal(response.status, 403);
  assert.equal(f.calls.startSession, 0);
  assert.equal(f.calls.service.length, 0);
});

test("Respinge gestionarul care nu este administrator", async () => {
  const f = setup({
    actor: createManagerActor(),
  });

  const response = await f.POST(createRequest());

  assert.equal(response.status, 403);
  assert.equal(f.calls.forbidden, 1);
  assert.equal(f.calls.startSession, 0);
  assert.equal(f.calls.service.length, 0);
});

test("Solicită permisiunea de editare a inventarului", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.equal(f.calls.permissions.length, 1);

  assert.equal(f.calls.permissions[0].resources, policy.inventory);

  assert.equal(f.calls.permissions[0].action, "edit");
});

test("Verifică autorizarea înainte de citirea corpului cererii", async () => {
  const f = setup({
    actor: createManagerActor(),
  });

  let bodyRead = false;

  const response = await f.POST({
    async json() {
      bodyRead = true;
      return {};
    },
  });

  assert.equal(response.status, 403);
  assert.equal(bodyRead, false);
});

// ============================================================
// INTERPRETAREA CERERII
// ============================================================

test("Respinge un corp JSON invalid", async () => {
  const f = setup();

  const request = new Request(
    "http://localhost/api/it/equipment/assignment-mode",
    {
      method: "POST",
      body: "{invalid-json",
    },
  );

  const response = await f.POST(request);

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.match(data.error, /JSON invalide/);
  assert.equal(f.calls.startSession, 0);
  assert.equal(f.calls.service.length, 0);
});

test("Respinge cererea fără corp", async () => {
  const f = setup();

  const request = new Request(
    "http://localhost/api/it/equipment/assignment-mode",
    {
      method: "POST",
    },
  );

  const response = await f.POST(request);

  assert.equal(response.status, 400);
  assert.equal(f.calls.startSession, 0);
});

// ============================================================
// OPERAȚIUNI REUȘITE
// ============================================================

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Procesează alocarea ${assignmentMode}`, async () => {
    const f = setup();

    const response = await f.POST(createRequest({ assignmentMode }));

    const data = await response.json();

    assert.equal(response.status, 200);

    assert.deepEqual(data, {
      success: true,
      updatedCount: 2,
    });

    assert.equal(f.calls.service.length, 1);

    assert.equal(f.calls.service[0].body.assignmentMode, assignmentMode);
  });
}

test("Transmite serviciului utilizatorul autentificat", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.equal(f.calls.service[0].user, f.actor);
});

test("Transmite serviciului datele originale ale cererii", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.deepEqual(f.calls.service[0].body, {
    equipmentIds: ["CIT0001", "CIT0002"],
    assignmentMode: "mobile",
    reason: "Clasificare inițială",
  });
});

test("Răspunsul conține exclusiv rezultatul operațiunii", async () => {
  const f = setup();

  const response = await f.POST(createRequest());

  const data = await response.json();

  assert.deepEqual(Object.keys(data).sort(), ["success", "updatedCount"]);
});

// ============================================================
// TRANZACȚII
// ============================================================

test("Deschide o singură sesiune și o singură tranzacție", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.equal(f.calls.startSession, 1);
  assert.equal(f.calls.transactions, 1);
  assert.equal(f.calls.commits, 1);
  assert.equal(f.calls.endSession, 1);
});

test("Execută serviciul în interiorul tranzacției", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.equal(f.calls.service[0].transactionActive, true);
  assert.equal(f.calls.service[0].session, f.session);
});

test("Respectă ordinea operațiunilor tranzacționale", async () => {
  const f = setup();

  await f.POST(createRequest());

  assert.deepEqual(f.calls.order, [
    "permission",
    "startSession",
    "transaction",
    "service",
    "commit",
    "endSession",
  ]);
});

// ============================================================
// ERORI DE VALIDARE ȘI DE BUSINESS
// ============================================================

test("Returnează 400 pentru erorile de validare", async () => {
  const f = setup({
    serviceError: new RangeError("Mod de alocare invalid."),
  });

  const response = await f.POST(createRequest());

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.error, "Mod de alocare invalid.");

  assert.equal(f.calls.commits, 0);
  assert.equal(f.calls.rejectedTransactions, 1);
  assert.equal(f.calls.endSession, 1);
});

test("Returnează 400 pentru încălcarea regulilor de business", async () => {
  const f = setup({
    serviceError: new StockError("Echipamente neeligibile."),
  });

  const response = await f.POST(createRequest());

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.error, "Echipamente neeligibile.");

  assert.equal(f.calls.commits, 0);
  assert.equal(f.calls.rejectedTransactions, 1);
  assert.equal(f.calls.endSession, 1);
});

// ============================================================
// ERORI INTERNE
// ============================================================

test("Returnează 500 dacă serviciul eșuează neașteptat", async () => {
  const f = setup({
    serviceError: new Error("Eroare internă simulată."),
  });

  const response = await f.POST(createRequest());

  const data = await response.json();

  assert.equal(response.status, 500);

  assert.equal(data.error, "Stabilirea modului de alocare a eșuat.");

  assert.equal(f.calls.commits, 0);
  assert.equal(f.calls.endSession, 1);
});

test("Nu expune detaliile tehnice ale erorilor interne", async () => {
  const f = setup({
    serviceError: new Error("INTERNAL_TEST_ERROR"),
  });

  const response = await f.POST(createRequest());

  const text = await response.text();

  assert.equal(response.status, 500);
  assert.equal(text.includes("INTERNAL_TEST_ERROR"), false);
  assert.equal(text.includes("stack"), false);
});

test("Gestionează eșecul deschiderii sesiunii MongoDB", async () => {
  const f = setup({
    sessionError: new Error("Eroare simulată de conectare."),
  });

  const response = await f.POST(createRequest());

  assert.equal(response.status, 500);
  assert.equal(f.calls.startSession, 1);
  assert.equal(f.calls.transactions, 0);
  assert.equal(f.calls.service.length, 0);
  assert.equal(f.calls.endSession, 0);
});

test("Nu returnează succes dacă tranzacția nu este confirmată", async () => {
  const f = setup({
    commitError: new Error("Confirmare eșuată."),
  });

  const response = await f.POST(createRequest());

  assert.equal(response.status, 500);

  assert.equal(f.calls.service.length, 1);
  assert.equal(f.calls.commits, 0);
  assert.equal(f.calls.rejectedTransactions, 1);
  assert.equal(f.calls.endSession, 1);
});
