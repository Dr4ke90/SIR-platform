import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm serviciul folosind un repository simulat în memorie.
function loadCounterService(initialSequence = 0) {
  let sequence = initialSequence;
  let incrementCalls = 0;

  const service = loadModule(
    "src/infrastructure/counters/services/counter.service.ts",
    {
      "@/infrastructure/counters/repositories/counter.repository": {
        getCurrentSequence: async () => sequence,

        incrementSequence: async () => {
          incrementCalls++;

          if (sequence === null || sequence >= Number.MAX_SAFE_INTEGER) {
            throw new Error("Contor indisponibil.");
          }

          sequence++;

          return sequence;
        },
      },
    },
  );

  return {
    ...service,
    getSequence: () => sequence,
    getIncrementCalls: () => incrementCalls,
  };
}

// Simulăm o sesiune MongoDB cu tranzacție activă.
const activeSession = {
  inTransaction: () => true,
};

// ============================================================
// FORMATAREA IDENTIFICATORILOR
// ============================================================

test("Formatează identificatorul cu minimum patru cifre", () => {
  const { formatDocumentId } = loadCounterService();

  assert.equal(formatDocumentId("P", 1), "P0001");
  assert.equal(formatDocumentId("R", 167), "R0167");
  assert.equal(formatDocumentId("TA", 25), "TA0025");
});

test("Permite configurarea numărului minim de cifre", () => {
  const { formatDocumentId } = loadCounterService();

  assert.equal(formatDocumentId("AC", 5, 6), "AC000005");
});

test("Numerotarea continuă după 9999 fără trunchiere", () => {
  const { formatDocumentId } = loadCounterService();

  assert.equal(formatDocumentId("P", 10000), "P10000");
});

test("Elimină spațiile de la extremitățile prefixului", () => {
  const { formatDocumentId } = loadCounterService();

  assert.equal(formatDocumentId("  TG  ", 12), "TG0012");
});

test("Respinge prefixele goale", () => {
  const { formatDocumentId } = loadCounterService();

  assert.throws(() => formatDocumentId("", 1), /Prefixul/);
  assert.throws(() => formatDocumentId("   ", 1), /Prefixul/);
});

test("Respinge numerele de document invalide", () => {
  const { formatDocumentId } = loadCounterService();

  const invalidSequences = [
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ];

  for (const sequence of invalidSequences) {
    assert.throws(
      () => formatDocumentId("P", sequence),
      /Numărul documentului este invalid/,
    );
  }
});

test("Respinge valorile invalide pentru padding", () => {
  const { formatDocumentId } = loadCounterService();

  for (const padding of [0, -1, 1.5, 21, NaN]) {
    assert.throws(
      () => formatDocumentId("P", 1, padding),
      /Lungimea identificatorului este invalidă/,
    );
  }
});

// ============================================================
// PREVIZUALIZAREA IDENTIFICATORILOR
// ============================================================

test("Previzualizează următorul identificator", async () => {
  const { previewDocumentId } = loadCounterService(557);

  const id = await previewDocumentId("movements.handover", "P");

  assert.equal(id, "P0558");
});

test("Previzualizarea repetată nu modifică valoarea contorului", async () => {
  const service = loadCounterService(557);

  const first = await service.previewDocumentId("movements.handover", "P");

  const second = await service.previewDocumentId("movements.handover", "P");

  assert.equal(first, "P0558");
  assert.equal(second, "P0558");
  assert.equal(service.getSequence(), 557);
  assert.equal(service.getIncrementCalls(), 0);
});

test("Un contor inițializat cu zero începe de la 0001", async () => {
  const { previewDocumentId } = loadCounterService(0);

  const id = await previewDocumentId("movements.employeeTransfer", "TA");

  assert.equal(id, "TA0001");
});

test("Previzualizarea respinge un contor neinițializat", async () => {
  const { previewDocumentId } = loadCounterService(null);

  await assert.rejects(
    () => previewDocumentId("movements.return", "R"),
    /nu este inițializat/,
  );
});

test("Previzualizarea respinge depășirea limitei numerice", async () => {
  const { previewDocumentId } = loadCounterService(Number.MAX_SAFE_INTEGER);

  await assert.rejects(
    () => previewDocumentId("movements.handover", "P"),
    /Numărul documentului este invalid/,
  );
});

// ============================================================
// ALOCAREA IDENTIFICATORILOR
// ============================================================

test("Alocarea incrementează contorul o singură dată", async () => {
  const service = loadCounterService(557);

  const id = await service.allocateDocumentId(
    "movements.handover",
    "P",
    activeSession,
  );

  assert.equal(id, "P0558");
  assert.equal(service.getSequence(), 558);
  assert.equal(service.getIncrementCalls(), 1);
});

test("Alocările succesive generează identificatori consecutivi", async () => {
  const service = loadCounterService(166);

  const first = await service.allocateDocumentId(
    "movements.return",
    "R",
    activeSession,
  );

  const second = await service.allocateDocumentId(
    "movements.return",
    "R",
    activeSession,
  );

  assert.equal(first, "R0167");
  assert.equal(second, "R0168");
  assert.equal(service.getSequence(), 168);
});

test("Alocarea este refuzată în lipsa unei tranzacții active", async () => {
  const service = loadCounterService(10);

  const inactiveSession = {
    inTransaction: () => false,
  };

  await assert.rejects(
    () =>
      service.allocateDocumentId("movements.handover", "P", inactiveSession),
    /tranzacție activă/,
  );

  assert.equal(service.getSequence(), 10);
  assert.equal(service.getIncrementCalls(), 0);
});

test("Alocarea propagă eroarea unui contor neinițializat", async () => {
  const service = loadCounterService(null);

  await assert.rejects(
    () => service.allocateDocumentId("movements.handover", "P", activeSession),
    /Contor indisponibil/,
  );
});

test("Alocarea propagă eroarea depășirii limitei numerice", async () => {
  const service = loadCounterService(Number.MAX_SAFE_INTEGER);

  await assert.rejects(
    () => service.allocateDocumentId("movements.handover", "P", activeSession),
    /Contor indisponibil/,
  );

  assert.equal(service.getSequence(), Number.MAX_SAFE_INTEGER);
});
