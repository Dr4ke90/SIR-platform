import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createEquipment,
  createTablet,
  createPhone,
} from "../fixtures/movementEquipmentFixtures.mjs";

import { createActiveSession } from "../fixtures/movementParticipantFixtures.mjs";

// Încărcăm repository-ul folosind un model Mongoose simulat.
function loadEquipmentCustodyRepo({ result = [], error = null } = {}) {
  const calls = {
    find: [],
    collectionFind: [],
  };
  // Simulăm interogarea Mongoose pentru citirea echipamentelor.
  const Model = {
    // Simulăm interogarea directă a colecției MongoDB.
    collection: {
      find(filter, options) {
        calls.collectionFind.push({ filter, options });

        return {
          async toArray() {
            if (error) {
              throw error;
            }

            // Aplicăm filtrele asupra documentelor sintetice.
            return result
              .filter((document) => {
                if (!filter.id.$in.includes(document.id)) {
                  return false;
                }

                if (document.assignmentMode !== filter.assignmentMode) {
                  return false;
                }

                if (document.updatedBy !== filter.updatedBy) {
                  return false;
                }

                // Simulăm comportamentul operatorului $elemMatch.
                const expected = filter.stockHistory.$elemMatch;

                return document.stockHistory?.some((event) =>
                  Object.entries(expected).every(
                    ([key, value]) => event[key] === value,
                  ),
                );
              })
              .map((document) => ({
                id: document.id,
              }));
          },
        };
      },
    },

    find(filter, projection) {
      const call = {
        filter,
        projection,
        session: undefined,
        lean: false,
        executed: false,
      };

      calls.find.push(call);

      return {
        session(value) {
          call.session = value;
          return this;
        },

        lean() {
          call.lean = true;
          return this;
        },

        async exec() {
          call.executed = true;

          if (error) {
            throw error;
          }

          return result;
        },
      };
    },
  };

  // Încărcăm implementarea reală a repository-ului.
  const repository = loadModule(
    "src/features/equipment/server/repositories/equipmentCustodyRepo.ts",
    {
      "@/features/equipment/server/models/equipmentBaseSchema": {
        __esModule: true,
        default: Model,
      },
    },
  );

  return {
    ...repository,
    calls,
  };
}

// ============================================================
// CITIREA ECHIPAMENTELOR
// ============================================================

test("Returnează echipamentele găsite", async () => {
  const equipment = [createEquipment(), createTablet(), createPhone()];

  const repository = loadEquipmentCustodyRepo({
    result: equipment,
  });

  const result = await repository.assets(
    equipment.map((item) => item.id),
    createActiveSession(),
  );

  assert.deepEqual(result, equipment);
});

test("Returnează o listă goală în lipsa rezultatelor", async () => {
  const repository = loadEquipmentCustodyRepo();

  const result = await repository.assets(["CIT9999"], createActiveSession());

  assert.deepEqual(result, []);
});

test("Execută o singură interogare pentru mai multe echipamente", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(
    ["CIT0001", "CTB0001", "CTM0001"],
    createActiveSession(),
  );

  assert.equal(repository.calls.find.length, 1);
});

test("Utilizează operatorul $in pentru identificatori", async () => {
  const repository = loadEquipmentCustodyRepo();

  const ids = ["CIT0001", "CTB0001", "CTM0001"];

  await repository.assets(ids, createActiveSession());

  const { filter } = repository.calls.find[0];

  assert.deepEqual(structuredClone(filter), {
    id: {
      $in: ids,
    },
  });
});

// ============================================================
// PROIECȚIA MONGODB
// ============================================================

test("Exclude identificatorul intern MongoDB", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  assert.equal(projection._id, 0);
});

test("Include proprietățile de identificare", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = ["id", "type", "category"];

  for (const field of fields) {
    assert.equal(projection[field], 1);
  }
});

test("Include informațiile tehnice ale echipamentelor", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = ["model", "series", "config"];

  for (const field of fields) {
    assert.equal(projection[field], 1);
  }
});

test("Include informațiile dispozitivelor mobile", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CTB0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = ["imei", "simNo", "simSn"];

  for (const field of fields) {
    assert.equal(projection[field], 1);
  }
});

test("Include proprietățile custodiei curente", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = [
    "custodianId",
    "projectId",
    "departmentId",
    "locationId",
    "assignmentMode",
  ];

  for (const field of fields) {
    assert.equal(projection[field], 1);
  }
});

test("Include gestiunea actuală și gestiunea de proveniență", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  assert.equal(projection.stockroomId, 1);
  assert.equal(projection.originRoomId, 1);
});

test("Include statusul operațional și observațiile", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  assert.equal(projection.stockStatus, 1);
  assert.equal(projection.notes, 1);
});

test("Exclude istoricul și logurile echipamentelor", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = ["logs", "stockHistory", "pvRef"];

  for (const field of fields) {
    assert.equal(Object.hasOwn(projection, field), false);
  }
});

test("Exclude informațiile financiare și administrative", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const fields = [
    "price",
    "entryId",
    "requirementId",
    "refInvoice",
    "createdBy",
    "createdAt",
    "updatedBy",
    "updatedAt",
  ];

  for (const field of fields) {
    assert.equal(Object.hasOwn(projection, field), false);
  }
});

test("Proiecția conține exclusiv proprietățile necesare", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  const { projection } = repository.calls.find[0];

  const expectedFields = [
    "_id",
    "id",
    "type",
    "category",
    "model",
    "series",
    "config",
    "imei",
    "simNo",
    "simSn",
    "custodianId",
    "projectId",
    "departmentId",
    "locationId",
    "stockroomId",
    "originRoomId",
    "assignmentMode",
    "stockStatus",
    "notes",
  ];

  assert.deepEqual(Object.keys(projection).sort(), expectedFields.sort());
});

// ============================================================
// SESIUNI ȘI EXECUTAREA INTEROGĂRILOR
// ============================================================

test("Transmite sesiunea MongoDB primită", async () => {
  const repository = loadEquipmentCustodyRepo();
  const session = createActiveSession();

  await repository.assets(["CIT0001"], session);

  assert.equal(repository.calls.find[0].session, session);
});

test("Utilizează lean pentru citirea documentelor", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  assert.equal(repository.calls.find[0].lean, true);
});

test("Execută interogarea folosind exec", async () => {
  const repository = loadEquipmentCustodyRepo();

  await repository.assets(["CIT0001"], createActiveSession());

  assert.equal(repository.calls.find[0].executed, true);
});

test("Propagă erorile tehnice ale interogării", async () => {
  const error = new Error("Eroare simulată la citire.");

  const repository = loadEquipmentCustodyRepo({ error });

  await assert.rejects(
    () => repository.assets(["CIT0001"], createActiveSession()),
    (receivedError) => receivedError === error,
  );
});

test("Nu modifică lista originală de identificatori", async () => {
  const repository = loadEquipmentCustodyRepo();

  const ids = ["CTB0001", "CIT0001", "CTM0001"];
  const original = [...ids];

  await repository.assets(ids, createActiveSession());

  assert.deepEqual(ids, original);
});

// ============================================================
// VERIFICAREA PERSISTENȚEI MODULUI DE ALOCARE
// ============================================================

// Generăm un document sintetic actualizat corect.
function createPersistedEquipment(overrides = {}) {
  return {
    id: "CIT0001",
    assignmentMode: "mobile",
    updatedBy: "U0001",

    stockHistory: [
      {
        operationId: "operation-1",
        action: "Stabilire mod de alocare",
        assignmentMode: "mobile",
        actor: "U0001",
      },
    ],

    ...overrides,
  };
}

// Pregătim verificarea persistenței folosind documente sintetice.
function setupPersistence(documents, error = null) {
  const repository = loadEquipmentCustodyRepo({
    result: documents,
    error,
  });

  const session = createActiveSession();

  return {
    calls: repository.calls,
    session,

    verify(ids = ["CIT0001"]) {
      return repository.verifyAssignmentModePersistence(
        ids,
        "mobile",
        "operation-1",
        "U0001",
        session,
      );
    },
  };
}

// ============================================================
// DOCUMENTE VALIDE
// ============================================================

test("Confirmă persistența unui echipament actualizat corect", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  assert.equal(await f.verify(), true);
});

test("Confirmă persistența întregului lot", async () => {
  const f = setupPersistence([
    createPersistedEquipment({ id: "CIT0001" }),
    createPersistedEquipment({ id: "CTB0001" }),
    createPersistedEquipment({ id: "CTM0001" }),
  ]);

  const result = await f.verify(["CIT0001", "CTB0001", "CTM0001"]);

  assert.equal(result, true);
  assert.equal(f.calls.collectionFind.length, 1);
});

test("Verificarea utilizează sesiunea tranzacției curente", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  await f.verify();

  const { options } = f.calls.collectionFind[0];

  assert.equal(options.session, f.session);
});

test("Verificarea solicită exclusiv identificatorii", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  await f.verify();

  const { options } = f.calls.collectionFind[0];

  assert.deepEqual(structuredClone(options.projection), {
    _id: 0,
    id: 1,
  });
});

test("Interogarea verifică toate proprietățile obligatorii", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  await f.verify();

  const { filter } = f.calls.collectionFind[0];

  assert.deepEqual(structuredClone(filter), {
    id: { $in: ["CIT0001"] },
    assignmentMode: "mobile",
    updatedBy: "U0001",
    stockHistory: {
      $elemMatch: {
        operationId: "operation-1",
        action: "Stabilire mod de alocare",
        assignmentMode: "mobile",
        actor: "U0001",
      },
    },
  });
});

// ============================================================
// DOCUMENTE INCOMPLETE
// ============================================================

test("Respinge documentul fără assignmentMode", async () => {
  const item = createPersistedEquipment();

  delete item.assignmentMode;

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

test("Respinge documentul fără updatedBy", async () => {
  const item = createPersistedEquipment();

  delete item.updatedBy;

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

test("Respinge documentul fără operationId în istoric", async () => {
  const item = createPersistedEquipment();

  delete item.stockHistory[0].operationId;

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

test("Respinge documentul fără assignmentMode în istoric", async () => {
  const item = createPersistedEquipment();

  delete item.stockHistory[0].assignmentMode;

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

// Reproducem structura documentului incomplet identificat.
test("Respinge documentul cu toate cele patru proprietăți lipsă", async () => {
  const item = createPersistedEquipment();

  delete item.assignmentMode;
  delete item.updatedBy;
  delete item.stockHistory[0].operationId;
  delete item.stockHistory[0].assignmentMode;

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

// ============================================================
// VALORI INCORECTE
// ============================================================

test("Respinge modul de alocare diferit de cel solicitat", async () => {
  const f = setupPersistence([
    createPersistedEquipment({
      assignmentMode: "fixed",
    }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge un alt operator al actualizării", async () => {
  const f = setupPersistence([
    createPersistedEquipment({
      updatedBy: "U9999",
    }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge un operationId diferit", async () => {
  const item = createPersistedEquipment();

  item.stockHistory[0].operationId = "operation-2";

  const f = setupPersistence([item]);

  assert.equal(await f.verify(), false);
});

test("Respinge un istoric gol", async () => {
  const f = setupPersistence([
    createPersistedEquipment({
      stockHistory: [],
    }),
  ]);

  assert.equal(await f.verify(), false);
});

// Verificăm că proprietățile trebuie să aparțină
// aceluiași eveniment din istoric.
test("Nu combină proprietăți din evenimente diferite", async () => {
  const f = setupPersistence([
    createPersistedEquipment({
      stockHistory: [
        {
          operationId: "operation-1",
          action: "Stabilire mod de alocare",
          assignmentMode: "fixed",
          actor: "U0001",
        },
        {
          operationId: "operation-2",
          action: "Stabilire mod de alocare",
          assignmentMode: "mobile",
          actor: "U0001",
        },
      ],
    }),
  ]);

  assert.equal(await f.verify(), false);
});

// ============================================================
// INTEGRITATEA LOTULUI
// ============================================================

test("Respinge o selecție goală fără interogare", async () => {
  const f = setupPersistence([]);

  assert.equal(await f.verify([]), false);
  assert.equal(f.calls.collectionFind.length, 0);
});

test("Respinge identificatorii duplicați fără interogare", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  assert.equal(await f.verify(["CIT0001", "CIT0001"]), false);

  assert.equal(f.calls.collectionFind.length, 0);
});

test("Respinge lotul dacă lipsește un echipament", async () => {
  const f = setupPersistence([createPersistedEquipment()]);

  assert.equal(await f.verify(["CIT0001", "CIT0002"]), false);
});

test("Confirmă un lot complet de 192 de echipamente", async () => {
  const items = Array.from({ length: 192 }, (_, index) =>
    createPersistedEquipment({
      id: `CIT${index + 1}`,
    }),
  );

  const f = setupPersistence(items);

  const ids = items.map((item) => item.id);

  assert.equal(await f.verify(ids), true);
  assert.equal(f.calls.collectionFind.length, 1);
});

test("Respinge întregul lot dacă un singur echipament este incomplet", async () => {
  const items = Array.from({ length: 192 }, (_, index) =>
    createPersistedEquipment({
      id: `CIT${index + 1}`,
    }),
  );

  // Simulăm pierderea unei singure proprietăți.
  delete items[191].assignmentMode;

  const f = setupPersistence(items);

  const ids = items.map((item) => item.id);

  assert.equal(await f.verify(ids), false);
  assert.equal(f.calls.collectionFind.length, 1);
});

test("Propagă erorile apărute la verificarea persistenței", async () => {
  const f = setupPersistence([], new Error("Eroare simulată la verificare."));

  await assert.rejects(f.verify(), /Eroare simulată la verificare/);
});
