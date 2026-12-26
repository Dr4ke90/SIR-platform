import test from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { loadModule } from "../helpers/loadModule.mjs";

import { createUnclassifiedEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

// Simulăm eroarea de business.
class StockError extends Error {}

// Administrator sintetic utilizat în teste.
const admin = {
  id: "U0001",
  role: "admin",
};

// Simulăm o sesiune MongoDB cu tranzacție activă.
const session = {
  inTransaction: () => true,
};

// Încărcăm implementările reale ale regulilor de custodie.
const assignmentTypes = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

// Încărcăm utilitarul pentru recuperarea echipamentelor pierdute.
const statusBeforeLoss = loadModule(
  "src/features/equipment/utils/getStatusBeforeLoss.ts",
);

// Încărcăm regula de validare a proprietății patrimoniale.
const ownerDepartment = loadModule(
  "src/features/equipment/utils/resolveOwnerDepartment.ts",
);

// Încărcăm regulile de custodie împreună cu dependențele reale.
const custodyRules = loadModule(
  "src/features/equipment/utils/custodyRules.ts",
  {
    "../types/equipmentAssignment.type": assignmentTypes,
    "@/features/equipment/utils/getStatusBeforeLoss": statusBeforeLoss,
  },
);

// Încărcăm câmpurile urmărite în istoricul modificărilor.
const trackedFields = loadModule(
  "src/features/equipment/constants/equipmentTrackedFields.ts",
);

// Încărcăm mecanismul real de comparare a proprietăților.
const fieldChanges = loadModule(
  "src/features/logs/server/utils/getFieldChanges.ts",
  {
    "node:util": { isDeepStrictEqual },
  },
);

// Construim datele sintetice ale operațiunii.
function createPayload(overrides = {}) {
  return {
    equipmentIds: ["CIT0001"],
    stockroomId: "STOCKROOM-001",
    status: "Disponibil",
    reason: "Clasificare inițială",
    ...overrides,
  };
}

// Pregătim serviciul și simulăm dependențele externe.
function loadAssignStockroomService(options = {}) {
  const {
    items = [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        notes: "",
      }),
    ],
    canEdit = true,
    roomExists = true,
    persisted = true,
    matchedCount = 1,
    modifiedCount = 1,
  } = options;

  // Memorăm apelurile pentru verificarea comportamentului.
  const calls = {
    assets: [],
    managedRoom: [],
    record: [],
    verify: [],
    logs: [],
  };

  let operationCount = 0;

  const service = loadModule(
    "src/features/equipment/server/services/assignStockroomService.ts",
    {
      "server-only": {},

      // Simulăm verificarea permisiunilor.
      "@/features/permissions/policy": {
        can: () => canEdit,
        device: () => "equipment",
      },

      // Simulăm accesul la gestiune.
      "@/features/stockrooms/server/services/stockroomService": {
        StockError,

        check: (condition, message) => {
          if (!condition) {
            throw new StockError(message);
          }
        },

        managedRoom: async (actor, id, receivedSession) => {
          calls.managedRoom.push({
            actor,
            id,
            session: receivedSession,
          });

          if (!roomExists) {
            throw new StockError("Gestiunea nu există.");
          }

          // Simulăm o gestiune asociată unui departament.
          return {
            id,
            departmentId: "D001",
          };
        },
      },

      // Simulăm citirea și actualizarea echipamentelor.
      "@/features/equipment/server/repositories/equipmentCustodyRepo": {
        assets: async (ids, receivedSession) => {
          calls.assets.push({
            ids,
            session: receivedSession,
          });

          return items;
        },

        record: async (id, values, event, receivedSession) => {
          calls.record.push({
            id,
            values,
            event,
            session: receivedSession,
          });

          return {
            matchedCount,
            modifiedCount,
          };
        },

        // Simulăm verificarea persistenței întregului lot.
        verifyStockroomAssignmentPersistence: async (
          equipmentIds,
          stockroomId,
          ownerDepartmentId,
          operationId,
          actorId,
          reason,
          receivedSession,
        ) => {
          calls.verify.push({
            equipmentIds,
            stockroomId,
            ownerDepartmentId,
            operationId,
            actorId,
            reason,
            session: receivedSession,
          });

          return persisted;
        },
      },

      // Validatorul are propria suită de teste.
      "@/features/equipment/server/validators/validateAssignStockroom": {
        validateAssignStockroom: (body) => body,
      },

      // Reutilizăm regulile reale de business.
      "@/features/equipment/utils/custodyRules": custodyRules,

      "@/features/equipment/utils/resolveOwnerDepartment": ownerDepartment,

      "@/features/equipment/types/equipmentAssignment.type": assignmentTypes,

      "@/features/equipment/constants/equipmentTrackedFields": trackedFields,

      "@/features/logs/server/utils/getFieldChanges": fieldChanges,

      // Simulăm generarea identificatorului și salvarea logurilor.
      "@/features/logs/server/service/changeLogService": {
        generateOperationId: () => {
          operationCount++;

          return `OPERATION-${operationCount}`;
        },

        logManyChanges: async (logs, receivedSession) => {
          calls.logs.push({
            logs,
            session: receivedSession,
          });
        },
      },
    },
  );

  return {
    ...service,
    calls,
    getOperationCount: () => operationCount,
  };
}

// ============================================================
// OPERAȚIUNI REUȘITE
// ============================================================

test("Preia un echipament în gestiune", async () => {
  const service = loadAssignStockroomService();

  const result = await service.assignStockroom(admin, createPayload(), session);

  assert.equal(result.success, true);
  assert.equal(result.updatedCount, 1);
  assert.equal(service.calls.record.length, 1);
});

test("Preia simultan 200 de echipamente", async () => {
  const items = Array.from({ length: 200 }, (_, index) =>
    createUnclassifiedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
      custodianId: null,
      notes: "",
    }),
  );

  const service = loadAssignStockroomService({ items });

  const result = await service.assignStockroom(
    admin,
    createPayload({
      equipmentIds: items.map((item) => item.id),
    }),
    session,
  );

  assert.equal(result.success, true);
  assert.equal(result.updatedCount, 200);
  assert.equal(service.calls.record.length, 200);
  assert.equal(service.calls.logs.length, 1);
  assert.equal(service.calls.logs[0].logs.length, 200);
  assert.equal(service.getOperationCount(), 1);
});

test("Stabilește gestiunea curentă și gestiunea de origine", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const { values } = service.calls.record[0];

  assert.equal(values.stockroomId, "STOCKROOM-001");
  assert.equal(values.originRoomId, "STOCKROOM-001");
  assert.equal(values.stockStatus, "Disponibil");
  assert.equal(values.updatedBy, admin.id);
});

test("Elimină referințele atribuirii anterioare", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const { values } = service.calls.record[0];

  assert.equal(values.custodianId, null);
  assert.equal(values.assignmentMode, null);
  assert.equal(values.projectId, null);
  assert.equal(values.departmentId, null);
  assert.equal(values.locationId, null);
});

test("Permite preluarea echipamentelor din rezerva fictivă", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: "E0000",
        notes: "",
      }),
    ],
  });

  const result = await service.assignStockroom(admin, createPayload(), session);

  assert.equal(result.success, true);
  assert.equal(service.calls.record[0].values.custodianId, null);
});

test("Preluarea în gestiune nu modifică notițele existente", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        notes: "Notiță introdusă manual",
      }),
    ],
  });

  await service.assignStockroom(admin, createPayload(), session);

  const { values, event } = service.calls.record[0];

  // Notițele nu trebuie incluse în actualizare.
  assert.equal(Object.hasOwn(values, "notes"), false);

  // Motivul rămâne disponibil în istoricul operațiunii.
  assert.equal(event.reason, "Clasificare inițială");
});

test("Preluarea nu generează modificări artificiale pentru notițe", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const changes = service.calls.logs[0].logs[0].changes;

  assert.equal(
    changes.some((change) => change.field === "notes"),
    false,
  );
});

test("Înregistrează evenimentul în istoricul gestiunii", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const { event } = service.calls.record[0];

  assert.equal(event.action, "Preluare în gestiune");
  assert.equal(event.actor, admin.id);
  assert.equal(event.from, "Neclasificat");
  assert.equal(event.to, "Disponibil");
  assert.equal(event.reason, "Clasificare inițială");
  assert.equal(event.stockroomId, "STOCKROOM-001");
  assert.equal(event.operationId, "OPERATION-1");
});

test("Înregistrează modificările proprietăților în change_logs", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const log = service.calls.logs[0].logs[0];

  assert.equal(log.entityType, "equipment");
  assert.equal(log.entityId, "CIT0001");
  assert.equal(log.userId, admin.id);
  assert.equal(log.operationId, "OPERATION-1");

  assert.ok(
    log.changes.some(
      (change) =>
        change.field === "stockStatus" && change.newValue === "Disponibil",
    ),
  );

  assert.ok(
    log.changes.some(
      (change) =>
        change.field === "stockroomId" && change.newValue === "STOCKROOM-001",
    ),
  );
});

test("Folosește același operationId pentru istoric și loguri", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const event = service.calls.record[0].event;
  const log = service.calls.logs[0].logs[0];

  assert.equal(event.operationId, log.operationId);
  assert.equal(service.getOperationCount(), 1);
});

test("Folosește aceeași sesiune pentru toate operațiunile", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  assert.equal(service.calls.assets[0].session, session);
  assert.equal(service.calls.managedRoom[0].session, session);
  assert.equal(service.calls.record[0].session, session);
  assert.equal(service.calls.verify[0].session, session);
  assert.equal(service.calls.logs[0].session, session);
});

test("Verifică persistența echipamentelor actualizate", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  assert.equal(service.calls.verify.length, 1);

  const verification = service.calls.verify[0];

  assert.equal(verification.stockroomId, "STOCKROOM-001");
  assert.equal(verification.ownerDepartmentId, "D001");
  assert.equal(verification.operationId, "OPERATION-1");
  assert.equal(verification.actorId, admin.id);
  assert.equal(verification.reason, "Clasificare inițială");
});

// ============================================================
// TRANZACȚII ȘI PERMISIUNI
// ============================================================

test("Respinge operațiunea fără tranzacție activă", async () => {
  const service = loadAssignStockroomService();

  const inactiveSession = {
    inTransaction: () => false,
  };

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), inactiveSession),
    /tranzacție activă/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge preluarea efectuată de un utilizator obișnuit", async () => {
  const service = loadAssignStockroomService();

  const user = {
    id: "U0002",
    role: "user",
  };

  await assert.rejects(
    () => service.assignStockroom(user, createPayload(), session),
    /Doar administratorul/,
  );

  assert.equal(service.calls.assets.length, 0);
  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge echipamentele fără permisiune de editare", async () => {
  const service = loadAssignStockroomService({
    canEdit: false,
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /Nu ai dreptul/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge o gestiune inexistentă", async () => {
  const service = loadAssignStockroomService({
    roomExists: false,
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /Gestiunea nu există/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

// ============================================================
// ELIGIBILITATEA ECHIPAMENTELOR
// ============================================================

test("Respinge echipamentele inexistente", async () => {
  const service = loadAssignStockroomService({
    items: [],
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /nu au fost găsite/,
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge lotul dacă lipsește un echipament", async () => {
  const service = loadAssignStockroomService();

  await assert.rejects(
    () =>
      service.assignStockroom(
        admin,
        createPayload({
          equipmentIds: ["CIT0001", "CIT0002"],
        }),
        session,
      ),
    /nu au fost găsite/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge identificatorii duplicați din inventar", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({ id: "CIT0001" }),
      createUnclassifiedEquipment({ id: "CIT0001" }),
    ],
  });

  await assert.rejects(
    () =>
      service.assignStockroom(
        admin,
        createPayload({
          equipmentIds: ["CIT0001", "CIT0002"],
        }),
        session,
      ),
    /duplicați/,
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge echipamentele deja clasificate", async () => {
  const invalidStatuses = [
    "Disponibil",
    "Atribuit",
    "Defect",
    "În service",
    "De casat",
    "Casat",
  ];

  for (const stockStatus of invalidStatuses) {
    const service = loadAssignStockroomService({
      items: [
        createUnclassifiedEquipment({
          id: "CIT0001",
          stockStatus,
        }),
      ],
    });

    await assert.rejects(
      () => service.assignStockroom(admin, createPayload(), session),
      /nu mai este neclasificat/,
    );

    assert.equal(service.calls.record.length, 0);
    assert.equal(service.calls.logs.length, 0);
  }
});

test("Respinge echipamentele care aparțin deja unei gestiuni", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        stockroomId: "STOCKROOM-002",
      }),
    ],
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /aparține deja unei gestiuni/,
  );

  assert.equal(service.calls.record.length, 0);
});

test("Respinge echipamentele aflate în custodia unui angajat", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: "E0001",
      }),
    ],
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /nu mai este neclasificat|atribuit unui angajat/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Respinge întregul lot înainte de actualizare dacă un articol este neeligibil", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
      }),

      createUnclassifiedEquipment({
        id: "CIT0002",
        stockStatus: "Atribuit",
        custodianId: "E0002",
      }),
    ],
  });

  await assert.rejects(
    () =>
      service.assignStockroom(
        admin,
        createPayload({
          equipmentIds: ["CIT0001", "CIT0002"],
        }),
        session,
      ),
    /CIT0002/,
  );

  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

// ============================================================
// PROTECȚIA DATELOR EXISTENTE
// ============================================================

test("Preluarea păstrează intacte notițele istorice", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        notes: ["Informație istorică importantă"],
      }),
    ],
  });

  const result = await service.assignStockroom(admin, createPayload(), session);

  assert.equal(result.success, true);

  const { values } = service.calls.record[0];

  assert.equal(Object.hasOwn(values, "notes"), false);
});

// ============================================================
// ACTUALIZĂRI INCOMPLETE ȘI PERSISTENȚĂ
// ============================================================

test("Respinge actualizarea când documentul nu mai există", async () => {
  const service = loadAssignStockroomService({
    matchedCount: 0,
    modifiedCount: 0,
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /Actualizarea echipamentului/,
  );

  assert.equal(service.calls.logs.length, 0);
  assert.equal(service.calls.verify.length, 0);
});

test("Respinge actualizarea dacă documentul nu a fost modificat", async () => {
  const service = loadAssignStockroomService({
    matchedCount: 1,
    modifiedCount: 0,
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /Actualizarea echipamentului/,
  );

  assert.equal(service.calls.logs.length, 0);
  assert.equal(service.calls.verify.length, 0);
});

test("Respinge operațiunea dacă verificarea persistenței eșuează", async () => {
  const service = loadAssignStockroomService({
    persisted: false,
  });

  await assert.rejects(
    () => service.assignStockroom(admin, createPayload(), session),
    /Verificarea preluării în gestiune a eșuat/,
  );

  assert.equal(service.calls.record.length, 1);
  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.logs.length, 0);
});

test("Nu înregistrează loguri pentru un lot cu persistență incompletă", async () => {
  const items = Array.from({ length: 200 }, (_, index) =>
    createUnclassifiedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
      custodianId: null,
      notes: "",
    }),
  );

  const service = loadAssignStockroomService({
    items,
    persisted: false,
  });

  await assert.rejects(
    () =>
      service.assignStockroom(
        admin,
        createPayload({
          equipmentIds: items.map((item) => item.id),
        }),
        session,
      ),
    /Verificarea preluării în gestiune a eșuat/,
  );

  assert.equal(service.calls.record.length, 200);
  assert.equal(service.calls.verify.length, 1);
  assert.equal(service.calls.logs.length, 0);
});

// ============================================================
// PROPRIETATEA PATRIMONIALĂ LA PRELUAREA MULTIPLĂ
// ============================================================

test("Preluarea multiplă stabilește proprietarul echipamentului", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const { values, event } = service.calls.record[0];

  assert.equal(values.ownerDepartmentId, "D001");
  assert.equal(values.departmentId, null);

  assert.equal(event.ownerDepartmentId, "D001");
  assert.equal(event.stockroomId, "STOCKROOM-001");
});

test("Înregistrează stabilirea proprietarului în loguri", async () => {
  const service = loadAssignStockroomService();

  await service.assignStockroom(admin, createPayload(), session);

  const changes = service.calls.logs[0].logs[0].changes;

  const ownerChange = changes.find(
    (change) => change.field === "ownerDepartmentId",
  );

  assert.ok(ownerChange);
  assert.equal(ownerChange.oldValue, null);
  assert.equal(ownerChange.newValue, "D001");
});

test("Păstrează proprietarul existent fără loguri redundante", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        ownerDepartmentId: "D001",
      }),
    ],
  });

  await service.assignStockroom(admin, createPayload(), session);

  const changes = service.calls.logs[0].logs[0].changes;

  assert.equal(
    changes.some((change) => change.field === "ownerDepartmentId"),
    false,
  );
});

test("Respinge preluarea unui echipament care aparține altui departament", async () => {
  const service = loadAssignStockroomService({
    items: [
      createUnclassifiedEquipment({
        id: "CIT0001",
        custodianId: null,
        ownerDepartmentId: "D999",
      }),
    ],
  });

  await assert.rejects(
    service.assignStockroom(admin, createPayload(), session),
    /transfer patrimonial/,
  );

  // Operațiunea este respinsă înainte de orice scriere.
  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.verify.length, 0);
  assert.equal(service.calls.logs.length, 0);
});


test("Respinge întregul lot înainte de actualizare dacă ultimul echipament are alt proprietar", async () => {
  const items = Array.from({ length: 200 }, (_, index) =>
    createUnclassifiedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
      custodianId: null,
      ownerDepartmentId: null,
    }),
  );

  // Ultimul echipament aparține unui alt departament.
  items[199].ownerDepartmentId = "D999";

  const service = loadAssignStockroomService({ items });

  const payload = createPayload({
    equipmentIds: items.map((item) => item.id),
  });

  await assert.rejects(
    service.assignStockroom(admin, payload, session),
    /transfer patrimonial/,
  );

  // Nici primele 199 de echipamente nu trebuie actualizate.
  assert.equal(service.calls.record.length, 0);
  assert.equal(service.calls.verify.length, 0);
  assert.equal(service.calls.logs.length, 0);
});

test("Permite preluarea unui lot mixt cu proprietari compatibili", async () => {
  const items = Array.from({ length: 200 }, (_, index) =>
    createUnclassifiedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
      custodianId: null,

      // Jumătate dintre echipamente au deja proprietarul corect.
      ownerDepartmentId: index < 100 ? "D001" : null,
    }),
  );

  const service = loadAssignStockroomService({ items });

  const result = await service.assignStockroom(
    admin,
    createPayload({
      equipmentIds: items.map((item) => item.id),
    }),
    session,
  );

  assert.equal(result.success, true);
  assert.equal(result.updatedCount, 200);
  assert.equal(service.calls.record.length, 200);

  // Verificăm proprietarul fiecărui echipament și eveniment.
  for (const { values, event } of service.calls.record) {
    assert.equal(values.ownerDepartmentId, "D001");
    assert.equal(event.ownerDepartmentId, "D001");
  }

  // Doar cele 100 de echipamente fără proprietar
  // trebuie să genereze o modificare a acestei proprietăți.
  const ownerChanges = service.calls.logs[0].logs.filter((log) =>
    log.changes.some(
      (change) => change.field === "ownerDepartmentId",
    ),
  );

  assert.equal(ownerChanges.length, 100);
});