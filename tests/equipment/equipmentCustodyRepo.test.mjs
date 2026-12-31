import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createEquipment,
  createTablet,
  createPhone,
} from "../fixtures/movementEquipmentFixtures.mjs";

import { createActiveSession } from "../fixtures/movementParticipantFixtures.mjs";

// Simulăm operatorii MongoDB utilizați pentru verificarea
// persistenței operațiunilor de custodie.
function matchesCustodyFilter(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    // Cel puțin una dintre condițiile alternative
    // trebuie să fie îndeplinită.
    if (key === "$or") {
      return value.some((condition) =>
        matchesCustodyFilter(document, condition),
      );
    }

    const current = document[key];

    // MongoDB consideră câmpurile absente compatibile cu null.
    if (value === null) {
      return current == null;
    }

    // Verificăm apartenența la o listă de identificatori.
    if (typeof value === "object" && "$in" in value) {
      return value.$in.includes(current);
    }

    // Toate proprietățile trebuie să aparțină
    // aceluiași eveniment din istoric.
    if (typeof value === "object" && "$elemMatch" in value) {
      return (
        Array.isArray(current) &&
        current.some((event) => matchesCustodyFilter(event, value.$elemMatch))
      );
    }

    // Verificăm existența unei valori într-un array,
    // de exemplu referința procesului-verbal în pvRef.
    if (Array.isArray(current)) {
      return current.includes(value);
    }

    return current === value;
  });
}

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
              .filter((document) => matchesCustodyFilter(document, filter))
              .map((document) => {
                // Respectăm proiecția solicitată de repository.
                const projected = {};

                for (const [key, included] of Object.entries(
                  options.projection,
                )) {
                  if (included === 1 && Object.hasOwn(document, key)) {
                    projected[key] = document[key];
                  }
                }

                return projected;
              });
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

  // Verificăm proprietarul și informațiile de custodie.
  const fields = [
    "ownerDepartmentId",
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
    "ownerDepartmentId",
    "departmentId",
    "locationId",
    "stockroomId",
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

// ============================================================
// VERIFICAREA PERSISTENȚEI PRELUĂRII ÎN GESTIUNE
// ============================================================

// Construim un echipament preluat corect în gestiune.
function createStockroomEquipment(overrides = {}) {
  return {
    id: "CIT0001",
    stockroomId: "STOCKROOM-001",
    ownerDepartmentId: "D001",
    stockStatus: "Disponibil",
    updatedBy: "U0001",

    custodianId: null,
    assignmentMode: null,
    projectId: null,
    departmentId: null,
    locationId: null,

    notes: "Observație introdusă manual",

    stockHistory: [
      {
        operationId: "OPERATION-001",
        action: "Preluare în gestiune",
        actor: "U0001",
        stockroomId: "STOCKROOM-001",
        ownerDepartmentId: "D001",
        from: "Neclasificat",
        to: "Disponibil",
        reason: "Clasificare inițială",
      },
    ],

    ...overrides,
  };
}

// Pregătim verificarea persistenței într-un mediu izolat.
function createStockroomPersistenceFixture(
  documents = [createStockroomEquipment()],
) {
  const repository = loadEquipmentCustodyRepo({
    result: documents,
  });

  const session = createActiveSession();

  const verify = (ids = ["CIT0001"]) =>
    repository.verifyStockroomAssignmentPersistence(
      ids,
      "STOCKROOM-001",
      "D001",
      "OPERATION-001",
      "U0001",
      "Clasificare inițială",
      session,
    );

  return {
    verify,
    session,
    calls: repository.calls,
  };
}

test("Confirmă preluarea corectă în gestiune", async () => {
  const f = createStockroomPersistenceFixture();

  assert.equal(await f.verify(), true);
});

test("Verificarea preluării folosește sesiunea tranzacției", async () => {
  const f = createStockroomPersistenceFixture();

  await f.verify();

  assert.equal(f.calls.collectionFind.length, 1);
  assert.equal(f.calls.collectionFind[0].options.session, f.session);
});

test("Respinge preluarea fără gestiunea curentă", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ stockroomId: null }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge statusul nesalvat", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ stockStatus: undefined }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge statusul diferit de Disponibil", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ stockStatus: "Atribuit" }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge preluarea fără autorul actualizării", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ updatedBy: undefined }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge echipamentele care păstrează un responsabil", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ custodianId: "E0001" }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge echipamentele care păstrează modul de alocare", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ assignmentMode: "mobile" }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge referințele anterioare rămase în document", async () => {
  const fields = ["projectId", "departmentId", "locationId"];

  for (const field of fields) {
    const f = createStockroomPersistenceFixture([
      createStockroomEquipment({
        [field]: "REFERENCE-001",
      }),
    ]);

    assert.equal(await f.verify(), false);
  }
});

test("Respinge preluarea fără eveniment în istoric", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ stockHistory: [] }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge evenimentul cu operationId incorect", async () => {
  const item = createStockroomEquipment();

  item.stockHistory[0].operationId = "OPERATION-002";

  const f = createStockroomPersistenceFixture([item]);

  assert.equal(await f.verify(), false);
});

test("Respinge evenimentul cu motiv diferit", async () => {
  const item = createStockroomEquipment();

  item.stockHistory[0].reason = "Alt motiv";

  const f = createStockroomPersistenceFixture([item]);

  assert.equal(await f.verify(), false);
});

test("Confirmă preluarea chiar dacă notițele sunt goale", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({ notes: "" }),
  ]);

  assert.equal(await f.verify(), true);
});

test("Verificarea persistenței nu depinde de notițe", async () => {
  const f = createStockroomPersistenceFixture();

  assert.equal(await f.verify(), true);

  const projection = f.calls.collectionFind[0].options.projection;

  assert.equal(Object.hasOwn(projection, "notes"), false);
});

test("Respinge verificarea unei selecții goale", async () => {
  const f = createStockroomPersistenceFixture();

  assert.equal(await f.verify([]), false);
  assert.equal(f.calls.collectionFind.length, 0);
});

test("Respinge verificarea identificatorilor duplicați", async () => {
  const f = createStockroomPersistenceFixture();

  assert.equal(await f.verify(["CIT0001", "CIT0001"]), false);
  assert.equal(f.calls.collectionFind.length, 0);
});

test("Confirmă persistența unui lot de 200 de echipamente", async () => {
  const documents = Array.from({ length: 200 }, (_, index) =>
    createStockroomEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  const ids = documents.map((item) => item.id);

  const f = createStockroomPersistenceFixture(documents);

  assert.equal(await f.verify(ids), true);
  assert.equal(f.calls.collectionFind.length, 1);
});

test("Respinge un lot în care un singur echipament este incomplet", async () => {
  const documents = Array.from({ length: 200 }, (_, index) =>
    createStockroomEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  const ids = documents.map((item) => item.id);

  // Simulăm pierderea unei proprietăți la salvare.
  delete documents[125].stockroomId;

  const f = createStockroomPersistenceFixture(documents);

  assert.equal(await f.verify(ids), false);
});

// ============================================================
// PERSISTENȚA DEPARTAMENTULUI PROPRIETAR
// ============================================================

test("Respinge preluarea fără departament proprietar", async () => {
  const equipment = createStockroomEquipment();

  delete equipment.ownerDepartmentId;

  const f = createStockroomPersistenceFixture([equipment]);

  assert.equal(await f.verify(), false);
});

test("Respinge preluarea cu un proprietar incorect", async () => {
  const f = createStockroomPersistenceFixture([
    createStockroomEquipment({
      ownerDepartmentId: "D999",
    }),
  ]);

  assert.equal(await f.verify(), false);
});

test("Respinge preluarea dacă proprietarul lipsește din istoric", async () => {
  const equipment = createStockroomEquipment();

  delete equipment.stockHistory[0].ownerDepartmentId;

  const f = createStockroomPersistenceFixture([equipment]);

  assert.equal(await f.verify(), false);
});

test("Respinge preluarea dacă proprietarul din istoric este incorect", async () => {
  const equipment = createStockroomEquipment();

  equipment.stockHistory[0].ownerDepartmentId = "D999";

  const f = createStockroomPersistenceFixture([equipment]);

  assert.equal(await f.verify(), false);
});

test("Respinge un lot de 200 de echipamente dacă un singur proprietar este incorect", async () => {
  const documents = Array.from({ length: 200 }, (_, index) =>
    createStockroomEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  // Simulăm o persistență incorectă pentru un singur articol.
  documents[125].ownerDepartmentId = "D999";

  const f = createStockroomPersistenceFixture(documents);

  const ids = documents.map((item) => item.id);

  assert.equal(await f.verify(ids), false);
});

test("Respinge un lot de 200 de echipamente dacă un singur istoric este incomplet", async () => {
  const documents = Array.from({ length: 200 }, (_, index) =>
    createStockroomEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  // Proprietarul există pe echipament, dar lipsește din istoric.
  delete documents[125].stockHistory[0].ownerDepartmentId;

  const f = createStockroomPersistenceFixture(documents);

  const ids = documents.map((item) => item.id);

  assert.equal(await f.verify(ids), false);
});

// ============================================================
// VERIFICAREA PERSISTENȚEI PREDĂRII
// ============================================================

// Construim un scenariu cu două echipamente
// având moduri diferite de alocare.
function createHandoverPersistenceScenario() {
  const stockroomId = "G001";
  const employeeId = "E0001";
  const projectId = "PJ0001";
  const documentId = "P0001";
  const operationId = "operation-test-001";
  const actorId = "U0001";

  const session = createActiveSession();

  const items = [
    {
      equipmentId: "CIT0001",
      assignmentMode: "mobile",
    },
    {
      equipmentId: "CIT0002",
      assignmentMode: "fixed",
    },
  ];

  const documents = items.map((item) => ({
    id: item.equipmentId,

    stockroomId,
    custodianId: employeeId,
    projectId,

    departmentId: null,
    locationId: null,

    assignmentMode: item.assignmentMode,
    stockStatus: "Atribuit",
    updatedBy: actorId,

    pvRef: ["P0000", documentId],

    stockHistory: [
      {
        operationId,
        documentId,
        action: "Predare",
        actor: actorId,
        employee: employeeId,
        project: projectId,
        stockroomId,
        assignmentMode: item.assignmentMode,
        from: "Disponibil",
        to: "Atribuit",
      },
    ],
  }));

  const repository = loadEquipmentCustodyRepo({
    result: documents,
  });

  // Permitem modificarea selecției pentru testele negative.
  function verify(selectedItems = items) {
    return repository.verifyHandoverPersistence(
      selectedItems,
      stockroomId,
      employeeId,
      projectId,
      documentId,
      operationId,
      actorId,
      session,
    );
  }

  return {
    items,
    documents,
    repository,
    session,
    verify,
  };
}

test("Confirmă predarea unui lot mixt de echipamente", async () => {
  const scenario = createHandoverPersistenceScenario();

  assert.equal(await scenario.verify(), true);
});

test("Confirmă predarea exclusivă a echipamentelor mobile", async () => {
  const { items, verify } = createHandoverPersistenceScenario();

  assert.equal(await verify([items[0]]), true);
});

test("Confirmă predarea exclusivă a echipamentelor fixe", async () => {
  const { items, verify } = createHandoverPersistenceScenario();

  assert.equal(await verify([items[1]]), true);
});

test("Respinge verificarea unei predări goale", async () => {
  const { verify, repository } = createHandoverPersistenceScenario();

  assert.equal(await verify([]), false);
  assert.equal(repository.calls.collectionFind.length, 0);
});

test("Respinge identificatorii duplicați la predare", async () => {
  const { items, verify, repository } = createHandoverPersistenceScenario();

  assert.equal(await verify([items[0], items[0]]), false);
  assert.equal(repository.calls.collectionFind.length, 0);
});

test("Respinge predarea dacă lipsește un echipament", async () => {
  const { documents, verify } = createHandoverPersistenceScenario();

  documents.pop();

  assert.equal(await verify(), false);
});

test("Respinge inversarea modurilor de alocare", async () => {
  const { documents, verify } = createHandoverPersistenceScenario();

  documents[0].assignmentMode = "fixed";
  documents[1].assignmentMode = "mobile";

  assert.equal(await verify(), false);
});

// Verificăm proprietățile persistate în echipament.
for (const [field, invalidValue] of [
  ["stockroomId", "G999"],
  ["custodianId", "E9999"],
  ["projectId", "PJ9999"],
  ["stockStatus", "Disponibil"],
  ["updatedBy", "U9999"],
  ["departmentId", "D999"],
  ["locationId", "L999"],
  ["assignmentMode", null],
]) {
  test(`Respinge predarea dacă ${field} este incorect`, async () => {
    const { documents, verify } = createHandoverPersistenceScenario();

    documents[0][field] = invalidValue;

    assert.equal(await verify(), false);
  });
}

test("Respinge lipsa referinței procesului-verbal", async () => {
  const { documents, verify } = createHandoverPersistenceScenario();

  documents[0].pvRef = ["P0000"];

  assert.equal(await verify(), false);
});

test("Respinge lipsa evenimentului de predare", async () => {
  const { documents, verify } = createHandoverPersistenceScenario();

  documents[0].stockHistory = [];

  assert.equal(await verify(), false);
});

// Verificăm informațiile evenimentului istoric.
for (const [field, invalidValue] of [
  ["operationId", "operation-invalid"],
  ["documentId", "P9999"],
  ["action", "Retur"],
  ["actor", "U9999"],
  ["employee", "E9999"],
  ["project", "PJ9999"],
  ["stockroomId", "G999"],
  ["assignmentMode", "fixed"],
  ["from", "Defect"],
  ["to", "Disponibil"],
]) {
  test(`Respinge predarea dacă istoricul conține ${field} incorect`, async () => {
    const { documents, verify } = createHandoverPersistenceScenario();

    documents[0].stockHistory[0][field] = invalidValue;

    assert.equal(await verify(), false);
  });
}

test("Respinge proprietățile distribuite între evenimente diferite", async () => {
  const { documents, verify } = createHandoverPersistenceScenario();

  const event = documents[0].stockHistory[0];

  documents[0].stockHistory = [
    {
      ...event,
      documentId: "P9999",
    },
    {
      ...event,
      operationId: "operation-invalid",
    },
  ];

  assert.equal(await verify(), false);
});

test("Verifică întregul lot printr-o singură interogare", async () => {
  const { repository, verify } = createHandoverPersistenceScenario();

  await verify();

  assert.equal(repository.calls.collectionFind.length, 1);
});

test("Utilizează sesiunea tranzacției de predare", async () => {
  const { repository, session, verify } = createHandoverPersistenceScenario();

  await verify();

  const call = repository.calls.collectionFind[0];

  assert.equal(call.options.session, session);
});

test("Citește exclusiv identificatorii la verificarea predării", async () => {
  const { repository, verify } = createHandoverPersistenceScenario();

  await verify();

  const call = repository.calls.collectionFind[0];

  assert.deepEqual(structuredClone(call.options.projection), {
    _id: 0,
    id: 1,
  });
});
