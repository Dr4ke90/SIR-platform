import test from "node:test";
import assert from "node:assert/strict";

import { loadMovementRepository } from "../helpers/loadMovementRepository.mjs";

// ============================================================
// DATE SINTETICE PENTRU TESTARE
// ============================================================

// Simulăm o sesiune MongoDB cu tranzacție activă.
const session = {
  inTransaction: () => true,
};

// Document sintetic pentru verificarea repository-ului.
const movement = {
  id: "P0001",
  type: "handover",
  operationId: "operation-001",
  createdBy: "USR001",
  createdByName: "Operator Test",
  date: new Date("2026-01-10T10:00:00.000Z"),
};

// Rezultat sintetic pentru lista proceselor-verbale.
const movementListItem = {
  id: "P0001",
  type: "handover",
  date: new Date("2026-01-10T10:00:00.000Z"),
  sourceName: "Gestiune Test",
  destinationName: "Angajat Test",
  itemCount: 3,
  createdBy: "USR001",
  createdByName: "Operator Test",
  createdAt: new Date("2026-01-10T10:00:00.000Z"),
};

// Parametrii impliciți utilizați pentru paginare.
const defaultQuery = {
  page: 1,
  pageSize: 25,
};

// ============================================================
// CREAREA PROCESULUI-VERBAL
// ============================================================

test("Salvează procesul-verbal primit", async () => {
  const repository = loadMovementRepository();

  await repository.createMovement(movement, session);

  assert.equal(repository.calls.save.length, 1);
  assert.deepEqual(repository.calls.save[0].data, movement);
});

test("Transmite sesiunea MongoDB la salvare", async () => {
  const repository = loadMovementRepository();

  await repository.createMovement(movement, session);

  assert.equal(repository.calls.save[0].options.session, session);
});

test("Propagă erorile apărute la salvare", async () => {
  const error = new Error("Eroare simulată la salvare.");

  const repository = loadMovementRepository({
    saveError: error,
  });

  await assert.rejects(
    () => repository.createMovement(movement, session),
    (receivedError) => receivedError === error,
  );

  assert.equal(repository.calls.save.length, 1);
});

// ============================================================
// CITIREA DOCUMENTELOR INDIVIDUALE
// ============================================================

const lookupCases = [
  {
    method: "getMovementById",
    field: "id",
    value: "P0001",
  },
  {
    method: "getMovementByOperationId",
    field: "operationId",
    value: "operation-001",
  },
];

for (const { method, field, value } of lookupCases) {
  test(`${method} returnează documentul găsit`, async () => {
    const repository = loadMovementRepository({
      findOneResult: movement,
    });

    const result = await repository[method](value);

    assert.deepEqual(result, movement);
    assert.equal(repository.calls.findOne.length, 1);
  });

  test(`${method} utilizează filtrul corect`, async () => {
    const repository = loadMovementRepository();

    await repository[method](value);

    assert.deepEqual(structuredClone(repository.calls.findOne[0].filter), {
      [field]: value,
    });
  });

  test(`${method} returnează null pentru documente inexistente`, async () => {
    const repository = loadMovementRepository({
      findOneResult: null,
    });

    const result = await repository[method](value);

    assert.equal(result, null);
  });

  test(`${method} exclude proprietățile interne MongoDB`, async () => {
    const repository = loadMovementRepository();

    await repository[method](value);

    assert.equal(repository.calls.findOne[0].select, "-_id -__v");
  });

  test(`${method} utilizează lean și execută interogarea`, async () => {
    const repository = loadMovementRepository();

    await repository[method](value);

    const call = repository.calls.findOne[0];

    assert.equal(call.lean, true);
    assert.equal(call.executed, true);
  });

  test(`${method} transmite sesiunea MongoDB`, async () => {
    const repository = loadMovementRepository();

    await repository[method](value, session);

    assert.equal(repository.calls.findOne[0].session, session);
  });

  test(`${method} funcționează fără sesiune MongoDB`, async () => {
    const repository = loadMovementRepository();

    await repository[method](value);

    assert.equal(repository.calls.findOne[0].session, undefined);
  });

  test(`${method} propagă erorile de citire`, async () => {
    const error = new Error("Eroare simulată la citire.");

    const repository = loadMovementRepository({
      findOneError: error,
    });

    await assert.rejects(
      () => repository[method](value),
      (receivedError) => receivedError === error,
    );
  });
}

// ============================================================
// LISTAREA PROCESELOR-VERBALE
// ============================================================

test("Returnează lista paginată a proceselor-verbale", async () => {
  const repository = loadMovementRepository({
    aggregateResult: [
      {
        data: [movementListItem],
        metadata: [{ total: 1 }],
      },
    ],
  });

  const result = await repository.getMovements(defaultQuery);

  assert.deepEqual(result.data, [movementListItem]);
  assert.equal(result.total, 1);
  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 25);
  assert.equal(result.totalPages, 1);
});

test("Execută o singură agregare pentru date și total", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements(defaultQuery);

  assert.equal(repository.calls.aggregate.length, 1);
  assert.equal(repository.calls.aggregate[0].executed, true);
});

test("Returnează o listă goală când agregarea nu are rezultate", async () => {
  const repository = loadMovementRepository({
    aggregateResult: [],
  });

  const result = await repository.getMovements(defaultQuery);

  assert.equal(result.data.length, 0);
  assert.equal(result.total, 0);
  assert.equal(result.totalPages, 0);
});

test("Gestionează corect metadata fără rezultate", async () => {
  const repository = loadMovementRepository({
    aggregateResult: [
      {
        data: [],
        metadata: [],
      },
    ],
  });

  const result = await repository.getMovements(defaultQuery);

  assert.equal(result.total, 0);
  assert.equal(result.totalPages, 0);
});

test("Calculează corect numărul total de pagini", async () => {
  const repository = loadMovementRepository({
    aggregateResult: [
      {
        data: [],
        metadata: [{ total: 101 }],
      },
    ],
  });

  const result = await repository.getMovements({
    page: 1,
    pageSize: 25,
  });

  assert.equal(result.totalPages, 5);
});

test("Păstrează pagina și dimensiunea solicitate", async () => {
  const repository = loadMovementRepository();

  const result = await repository.getMovements({
    page: 3,
    pageSize: 50,
  });

  assert.equal(result.page, 3);
  assert.equal(result.pageSize, 50);
});

// ============================================================
// STRUCTURA AGREGĂRII MONGODB
// ============================================================

test("Construiește etapele match, sort și facet în ordinea corectă", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements(defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  assert.equal(pipeline.length, 3);
  assert.ok(pipeline[0].$match);
  assert.ok(pipeline[1].$sort);
  assert.ok(pipeline[2].$facet);
});

test("Aplică filtrele primite prin query", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    ...defaultQuery,
    filters: {
      type: "handover",
      equipmentId: "CIT0001",
    },
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[0].$match), {
    type: "handover",
    "items.equipmentId": "CIT0001",
  });
});

test("Sortează implicit descrescător după dată", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements(defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[1].$sort), {
    date: -1,
    _id: -1,
  });
});

test("Permite sortarea crescătoare după ID", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    ...defaultQuery,
    sortBy: "id",
    sortDirection: "asc",
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[1].$sort), {
    id: 1,
    _id: 1,
  });
});

test("Permite sortarea după data creării", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    ...defaultQuery,
    sortBy: "createdAt",
    sortDirection: "desc",
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[1].$sort), {
    createdAt: -1,
    _id: -1,
  });
});

test("Folosește sortarea implicită pentru câmpuri nepermise", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    ...defaultQuery,
    sortBy: "unauthorizedField",
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[1].$sort), {
    date: -1,
    _id: -1,
  });
});

test("Calculează corect skip pentru paginile următoare", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    page: 3,
    pageSize: 25,
  });

  const { pipeline } = repository.calls.aggregate[0];

  const data = pipeline[2].$facet.data;

  assert.equal(data[0].$skip, 50);
});

test("Aplică limita de documente solicitată", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements({
    page: 1,
    pageSize: 100,
  });

  const { pipeline } = repository.calls.aggregate[0];

  const data = pipeline[2].$facet.data;

  assert.equal(data[1].$limit, 100);
});

test("Aplică proiecția după paginare", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements(defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  const data = pipeline[2].$facet.data;

  assert.ok(data[2].$project);
  assert.ok(data[2].$project.itemCount);
  assert.ok(data[2].$project.sourceName);
  assert.ok(data[2].$project.destinationName);
});

test("Calculează separat numărul total al documentelor", async () => {
  const repository = loadMovementRepository();

  await repository.getMovements(defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[2].$facet.metadata), [
    { $count: "total" },
  ]);
});

test("Propagă erorile apărute la agregare", async () => {
  const error = new Error("Eroare simulată la agregare.");

  const repository = loadMovementRepository({
    aggregateError: error,
  });

  await assert.rejects(
    () => repository.getMovements(defaultQuery),
    (receivedError) => receivedError === error,
  );
});

// ============================================================
// ISTORICUL MIȘCĂRILOR UNUI ECHIPAMENT
// ============================================================

test("Filtrează mișcările după identificatorul echipamentului", async () => {
  const repository = loadMovementRepository();

  await repository.getMovementsByEquipmentId("CIT0001", defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  assert.equal(pipeline[0].$match["items.equipmentId"], "CIT0001");
});

test("Păstrează filtrele suplimentare ale istoricului", async () => {
  const repository = loadMovementRepository();

  await repository.getMovementsByEquipmentId("CIT0001", {
    ...defaultQuery,
    filters: {
      type: "return",
      createdBy: "USR001",
    },
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.deepEqual(structuredClone(pipeline[0].$match), {
    type: "return",
    createdBy: "USR001",
    "items.equipmentId": "CIT0001",
  });
});

test("Identificatorul echipamentului are prioritate asupra filtrelor", async () => {
  const repository = loadMovementRepository();

  await repository.getMovementsByEquipmentId("CIT0001", {
    ...defaultQuery,
    filters: {
      equipmentId: "CIT9999",
    },
  });

  const { pipeline } = repository.calls.aggregate[0];

  assert.equal(pipeline[0].$match["items.equipmentId"], "CIT0001");
});

test("Normalizează identificatorul echipamentului", async () => {
  const repository = loadMovementRepository();

  await repository.getMovementsByEquipmentId("  CIT0001  ", defaultQuery);

  const { pipeline } = repository.calls.aggregate[0];

  assert.equal(pipeline[0].$match["items.equipmentId"], "CIT0001");
});

test("Respinge identificatorul gol înaintea agregării", async () => {
  const repository = loadMovementRepository();

  for (const id of ["", "   "]) {
    await assert.rejects(
      () => repository.getMovementsByEquipmentId(id, defaultQuery),
      /Identificatorul echipamentului este obligatoriu/,
    );
  }

  assert.equal(repository.calls.aggregate.length, 0);
});

test("Nu modifică obiectul original de interogare", async () => {
  const repository = loadMovementRepository();

  const query = {
    ...defaultQuery,
    filters: {
      type: "handover",
    },
  };

  const original = structuredClone(query);

  await repository.getMovementsByEquipmentId("CIT0001", query);

  assert.deepEqual(query, original);
});
