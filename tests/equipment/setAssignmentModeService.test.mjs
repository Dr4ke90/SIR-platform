import test from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm limitele reale ale operațiunilor în masă.
const equipmentBulkConstants = loadModule(
  "src/features/equipment/constants/equipmentBulk.constants.ts",
);

import {
  createAssignedEquipment,
  createLegacyAssignedEquipment,
  createMobileAssignedEquipment,
  createFixedAssignedEquipment,
  createDefectiveEquipment,
  createServiceEquipment,
  createScrappedEquipment,
  createPendingDisposalEquipment,
  createUnclassifiedEquipment,
} from "../fixtures/movementEquipmentFixtures.mjs";

import {
  createAdminActor,
  createManagerActor,
} from "../fixtures/movementParticipantFixtures.mjs";

// ============================================================
// DEPENDENȚE REALE
// ============================================================

const policy = loadModule("src/features/permissions/policy.ts");

const categories = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

const equipmentTypes = loadModule(
  "src/features/equipment/constants/equipmentTypes.ts",
  {
    "@/features/equipment/constants/equipmentCategorys": categories,
  },
);

const assignment = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

const rules = loadModule(
  "src/features/equipment/utils/assignmentModeRules.ts",
  {
    "@/features/equipment/types/equipmentAssignment.type": assignment,
  },
);

const validator = loadModule(
  "src/features/equipment/server/validators/validateSetAssignmentMode.ts",
  {
    "@/features/equipment/constants/equipmentTypes": equipmentTypes,

    "@/features/equipment/constants/equipmentBulk.constants":
      equipmentBulkConstants,
  },
);

const trackedFields = loadModule(
  "src/features/equipment/constants/equipmentTrackedFields.ts",
);

const fieldChanges = loadModule(
  "src/features/logs/server/utils/getFieldChanges.ts",
  {
    "node:util": { isDeepStrictEqual },
  },
);

// ============================================================
// CONFIGURAREA MEDIULUI DE TESTARE
// ============================================================

function setup({
  items = [createAssignedEquipment({ id: "CIT0001" })],
  actor = createAdminActor(),
  transaction = true,
  deniedResource,
  failedRecordId,
  failLogs = false,
  persistenceValid = true,
} = {}) {
  // Memorăm operațiunile executate de serviciu.
  const calls = {
    assets: [],
    records: [],
    logs: [],
    persistence: [],
    operationIds: 0,
    permissions: [],
  };

  // Simulăm sesiunea MongoDB.
  const session = {
    inTransaction: () => transaction,
  };

  const service = loadModule(
    "src/features/equipment/server/services/setAssignmentModeService.ts",
    {
      "server-only": {},

      "@/features/permissions/policy": {
        ...policy,

        can(user, resource, action) {
          calls.permissions.push({ resource, action });

          if (resource === deniedResource) return false;

          return policy.can(user, resource, action);
        },
      },

      "@/features/stockrooms/server/services/stockroomService": {
        check(condition, message) {
          if (!condition) {
            throw new Error(message);
          }
        },
      },

      "@/features/equipment/server/repositories/equipmentCustodyRepo": {
        async assets(ids, currentSession) {
          calls.assets.push({
            ids: [...ids],
            session: currentSession,
          });

          return items.filter((item) => ids.includes(item.id));
        },

        async record(id, values, event, currentSession, documentId) {
          calls.records.push({
            id,
            values,
            event,
            session: currentSession,
            documentId,
          });

          if (id === failedRecordId) {
            return {
              matchedCount: 0,
              modifiedCount: 0,
            };
          }

          return {
            matchedCount: 1,
            modifiedCount: 1,
          };
        },

        // Simulăm verificarea proprietăților persistate.
        async verifyAssignmentModePersistence(
          equipmentIds,
          assignmentMode,
          operationId,
          actorId,
          currentSession,
        ) {
          calls.persistence.push({
            equipmentIds: [...equipmentIds],
            assignmentMode,
            operationId,
            actorId,
            session: currentSession,
            recordsBeforeVerification: calls.records.length,
            logsBeforeVerification: calls.logs.length,
          });

          return persistenceValid;
        },
      },

      "@/features/equipment/server/validators/validateSetAssignmentMode":
        validator,

      "@/features/equipment/utils/assignmentModeRules": rules,

      "@/features/equipment/constants/equipmentTrackedFields": trackedFields,

      "@/features/logs/server/utils/getFieldChanges": fieldChanges,

      "@/features/logs/server/service/changeLogService": {
        generateOperationId() {
          calls.operationIds++;

          return `operation-${calls.operationIds}`;
        },

        async logManyChanges(inputs, currentSession) {
          calls.logs.push({
            inputs,
            session: currentSession,
          });

          if (failLogs) {
            throw new Error("Eroare simulată la salvarea logurilor.");
          }
        },
      },
    },
  );

  // Construim cererea implicită pentru echipamentele din test.
  const payload = {
    equipmentIds: items.map((item) => item.id),
    assignmentMode: "mobile",
    reason: "Clasificare inițială",
  };

  return {
    actor,
    session,
    calls,
    items,

    execute(overrides = {}) {
      return service.setAssignmentMode(
        actor,
        { ...payload, ...overrides },
        session,
      );
    },
  };
}

// ============================================================
// OPERAȚIUNI VALIDE
// ============================================================

for (const mode of ["mobile", "fixed"]) {
  test(`Stabilește modul de alocare ${mode}`, async () => {
    const f = setup();

    const result = await f.execute({
      assignmentMode: mode,
    });

    assert.equal(result.success, true);
    assert.equal(result.updatedCount, 1);

    assert.equal(f.calls.records.length, 1);
    assert.equal(f.calls.records[0].values.assignmentMode, mode);
    assert.equal(f.calls.records[0].values.updatedBy, f.actor.id);
  });
}

test("Permite clasificarea echipamentelor istorice", async () => {
  const f = setup({
    items: [createLegacyAssignedEquipment()],
  });

  const result = await f.execute();

  assert.equal(result.updatedCount, 1);
});

test("Permite clasificarea mai multor categorii", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CTB0001" }),
      createAssignedEquipment({ id: "CTM0001" }),
    ],
  });

  const result = await f.execute();

  assert.equal(result.updatedCount, 3);

  assert.equal(f.calls.assets.length, 1);
  assert.equal(f.calls.records.length, 3);
  assert.equal(f.calls.logs.length, 1);
  assert.equal(f.calls.logs[0].inputs.length, 3);
});

test("Acceptă un lot de 500 de echipamente", async () => {
  const items = Array.from({ length: 500 }, (_, index) =>
    createAssignedEquipment({
      id: `CIT${index + 1}`,
    }),
  );

  const f = setup({ items });

  const result = await f.execute();

  assert.equal(result.updatedCount, 500);
  assert.equal(f.calls.assets.length, 1);
  assert.equal(f.calls.records.length, 500);
  assert.equal(f.calls.logs.length, 1);
  assert.equal(f.calls.logs[0].inputs.length, 500);
  assert.equal(f.calls.operationIds, 1);
});

// ============================================================
// TRANZACȚII
// ============================================================

test("Respinge operațiunea fără tranzacție activă", async () => {
  const f = setup({ transaction: false });

  await assert.rejects(f.execute(), /tranzacție activă/);

  assert.equal(f.calls.assets.length, 0);
  assert.equal(f.calls.records.length, 0);
  assert.equal(f.calls.logs.length, 0);
});

test("Toate operațiunile folosesc aceeași sesiune", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
    ],
  });

  await f.execute();

  assert.equal(f.calls.assets[0].session, f.session);

  for (const record of f.calls.records) {
    assert.equal(record.session, f.session);
  }

  assert.equal(f.calls.logs[0].session, f.session);
});

// ============================================================
// PERMISIUNI
// ============================================================

test("Respinge un gestionar care nu este administrator", async () => {
  const f = setup({
    actor: createManagerActor(),
  });

  await assert.rejects(f.execute(), /Doar administratorul/);

  assert.equal(f.calls.assets.length, 0);
  assert.equal(f.calls.records.length, 0);
  assert.equal(f.calls.logs.length, 0);
});

test("Verifică dreptul de editare pentru fiecare categorie", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CTB0001" }),
      createAssignedEquipment({ id: "CTM0001" }),
    ],
  });

  await f.execute();

  assert.deepEqual(f.calls.permissions, [
    { resource: "equipment", action: "edit" },
    { resource: "tablets", action: "edit" },
    { resource: "phones", action: "edit" },
  ]);
});

test("Respinge întregul lot dacă lipsește o permisiune", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CTB0001" }),
    ],
    deniedResource: "tablets",
  });

  await assert.rejects(f.execute(), /Nu ai dreptul/);

  assert.equal(f.calls.records.length, 0);
  assert.equal(f.calls.logs.length, 0);
});

// ============================================================
// VALIDAREA CERERII
// ============================================================

test("Respinge identificatorii duplicați înainte de citire", async () => {
  const f = setup();

  await assert.rejects(
    f.execute({
      equipmentIds: ["CIT0001", "CIT0001"],
    }),
    /duplicate/,
  );

  assert.equal(f.calls.assets.length, 0);
});

test("Respinge modul de alocare invalid înainte de citire", async () => {
  const f = setup();

  await assert.rejects(
    f.execute({ assignmentMode: "personal" }),
    /Mod de alocare invalid/,
  );

  assert.equal(f.calls.assets.length, 0);
});

test("Respinge operațiunea fără motiv înainte de citire", async () => {
  const f = setup();

  await assert.rejects(f.execute({ reason: "   " }), /obligatoriu/);

  assert.equal(f.calls.assets.length, 0);
});

test("Respinge modificarea proprietăților nepermise", async () => {
  const f = setup();

  await assert.rejects(
    f.execute({ stockStatus: "Disponibil" }),
    /câmpuri nepermise/,
  );

  assert.equal(f.calls.assets.length, 0);
});

// ============================================================
// EXISTENȚA ȘI ELIGIBILITATEA ECHIPAMENTELOR
// ============================================================

test("Respinge lotul dacă un echipament nu există", async () => {
  const f = setup();

  await assert.rejects(
    f.execute({
      equipmentIds: ["CIT0001", "CIT9999"],
    }),
    /nu au fost găsite/,
  );

  assert.equal(f.calls.records.length, 0);
  assert.equal(f.calls.logs.length, 0);
});

const ineligibleEquipment = [
  ["alocare mobilă existentă", createMobileAssignedEquipment],
  ["alocare fixă existentă", createFixedAssignedEquipment],
  ["echipament defect", createDefectiveEquipment],
  ["echipament în service", createServiceEquipment],
  ["echipament casat", createScrappedEquipment],
  ["echipament de casat", createPendingDisposalEquipment],
  ["echipament neclasificat", createUnclassifiedEquipment],
];

for (const [description, factory] of ineligibleEquipment) {
  test(`Respinge ${description}`, async () => {
    const f = setup({
      items: [factory({ id: "CIT0001" })],
    });

    await assert.rejects(f.execute(), /eligibile/);

    assert.equal(f.calls.records.length, 0);
    assert.equal(f.calls.logs.length, 0);
  });
}

test("Nu modifică niciun echipament dacă selecția este mixtă", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createFixedAssignedEquipment({ id: "CIT0002" }),
      createAssignedEquipment({ id: "CIT0003" }),
    ],
  });

  await assert.rejects(f.execute(), /eligibile/);

  assert.equal(f.calls.records.length, 0);
  assert.equal(f.calls.logs.length, 0);
  assert.equal(f.calls.operationIds, 0);
});

// ============================================================
// INTEGRITATEA PROPRIETĂȚILOR
// ============================================================

test("Actualizează exclusiv assignmentMode și updatedBy", async () => {
  const f = setup();

  await f.execute();

  const { values } = f.calls.records[0];

  assert.deepEqual(Object.keys(values).sort(), ["assignmentMode", "updatedBy"]);
});

test("Nu generează un proces-verbal", async () => {
  const f = setup();

  await f.execute();

  const record = f.calls.records[0];

  assert.equal(record.documentId, undefined);
  assert.equal(record.event.documentId, undefined);
  assert.equal(record.values.pvRef, undefined);
});

test("Nu modifică obiectul original al echipamentului", async () => {
  const f = setup();

  const original = structuredClone(f.items);

  await f.execute();

  assert.deepEqual(f.items, original);
});

// ============================================================
// ISTORIC OPERAȚIONAL
// ============================================================

test("Înregistrează autorul, motivul și modul de alocare", async () => {
  const f = setup();

  await f.execute({
    assignmentMode: "fixed",
    reason: "  Clasificare echipament fix  ",
  });

  const { event } = f.calls.records[0];

  assert.equal(event.action, "Stabilire mod de alocare");
  assert.equal(event.assignmentMode, "fixed");
  assert.equal(event.actor, f.actor.id);
  assert.equal(event.reason, "Clasificare echipament fix");
  assert.ok(Number.isFinite(event.at.getTime()));
});

test("Istoricul păstrează referințele custodiei existente", async () => {
  const item = createAssignedEquipment({
    id: "CIT0001",
    custodianId: "E0001",
    projectId: "P0001",
    departmentId: "D0001",
    locationId: "L0001",
  });

  const f = setup({ items: [item] });

  await f.execute();

  const { event } = f.calls.records[0];

  assert.equal(event.employee, item.custodianId);
  assert.equal(event.project, item.projectId);
  assert.equal(event.departmentId, item.departmentId);
  assert.equal(event.locationId, item.locationId);
});

test("Operațiunea nu generează o tranziție de status", async () => {
  const f = setup();

  await f.execute();

  const { event } = f.calls.records[0];

  assert.equal(event.from, undefined);
  assert.equal(event.to, undefined);
});

// ============================================================
// LOGURILE MODIFICĂRILOR
// ============================================================

test("Înregistrează exclusiv modificarea modului de alocare", async () => {
  const f = setup();

  await f.execute();

  const [log] = f.calls.logs[0].inputs;

  assert.equal(log.entityType, "equipment");
  assert.equal(log.entityId, "CIT0001");
  assert.equal(log.userId, f.actor.id);

  assert.equal(log.changes.length, 1);
  assert.equal(log.changes[0].field, "assignmentMode");
  assert.equal(log.changes[0].oldValue, null);
  assert.equal(log.changes[0].newValue, "mobile");
});

test("Istoricul și logurile folosesc același operationId", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
      createAssignedEquipment({ id: "CIT0003" }),
    ],
  });

  await f.execute();

  assert.equal(f.calls.operationIds, 1);

  const operationId = f.calls.records[0].event.operationId;

  assert.equal(operationId, "operation-1");

  for (const record of f.calls.records) {
    assert.equal(record.event.operationId, operationId);
  }

  for (const log of f.calls.logs[0].inputs) {
    assert.equal(log.operationId, operationId);
  }
});

test("Toate evenimentele din lot au aceeași dată", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
    ],
  });

  await f.execute();

  const dates = f.calls.records.map((record) => record.event.at.getTime());

  assert.equal(new Set(dates).size, 1);
});

// ============================================================
// GESTIONAREA ERORILOR
// ============================================================

test("Oprește procesarea dacă actualizarea unui echipament eșuează", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
      createAssignedEquipment({ id: "CIT0003" }),
    ],
    failedRecordId: "CIT0002",
  });

  await assert.rejects(f.execute(), /Actualizarea echipamentului a eșuat/);

  assert.equal(f.calls.records.length, 2);
  assert.equal(f.calls.logs.length, 0);
});

test("Propagă eroarea produsă la salvarea logurilor", async () => {
  const f = setup({ failLogs: true });

  await assert.rejects(f.execute(), /Eroare simulată la salvarea logurilor/);

  assert.equal(f.calls.records.length, 1);
  assert.equal(f.calls.logs.length, 1);
});

// ============================================================
// VERIFICAREA PERSISTENȚEI
// ============================================================

test("Verifică persistența o singură dată pentru întregul lot", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
      createAssignedEquipment({ id: "CIT0003" }),
    ],
  });

  await f.execute();

  assert.equal(f.calls.persistence.length, 1);

  const verification = f.calls.persistence[0];

  assert.deepEqual(verification.equipmentIds, [
    "CIT0001",
    "CIT0002",
    "CIT0003",
  ]);

  assert.equal(verification.assignmentMode, "mobile");
  assert.equal(verification.actorId, f.actor.id);
  assert.equal(verification.session, f.session);
});

test("Verificarea folosește același operationId ca istoricul", async () => {
  const f = setup();

  await f.execute();

  assert.equal(
    f.calls.persistence[0].operationId,
    f.calls.records[0].event.operationId,
  );
});

test("Verificarea se execută după actualizări și înainte de logs", async () => {
  const f = setup({
    items: [
      createAssignedEquipment({ id: "CIT0001" }),
      createAssignedEquipment({ id: "CIT0002" }),
    ],
  });

  await f.execute();

  const verification = f.calls.persistence[0];

  assert.equal(verification.recordsBeforeVerification, 2);
  assert.equal(verification.logsBeforeVerification, 0);
  assert.equal(f.calls.logs.length, 1);
});

test("Respinge operațiunea dacă proprietățile nu au fost persistate", async () => {
  const f = setup({
    persistenceValid: false,
  });

  await assert.rejects(f.execute(), /Verificarea persistenței/);

  assert.equal(f.calls.records.length, 1);
  assert.equal(f.calls.persistence.length, 1);
  assert.equal(f.calls.logs.length, 0);
});

// Reproducem scenariul în care MongoDB raportează documente
// modificate, dar verificarea valorilor persistate eșuează.
test("Nu confirmă actualizarea incompletă a 192 de echipamente", async () => {
  const items = Array.from({ length: 192 }, (_, index) =>
    createAssignedEquipment({
      id: `CIT${index + 1}`,
    }),
  );

  const f = setup({
    items,
    persistenceValid: false,
  });

  await assert.rejects(f.execute(), /Verificarea persistenței/);

  assert.equal(f.calls.records.length, 192);
  assert.equal(f.calls.persistence.length, 1);
  assert.equal(f.calls.logs.length, 0);
});

test("Nu verifică persistența dacă o actualizare eșuează", async () => {
  const f = setup({
    failedRecordId: "CIT0001",
  });

  await assert.rejects(f.execute(), /Actualizarea echipamentului a eșuat/);

  assert.equal(f.calls.persistence.length, 0);
  assert.equal(f.calls.logs.length, 0);
});
