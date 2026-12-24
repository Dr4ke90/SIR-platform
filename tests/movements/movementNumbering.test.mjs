import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Configurația așteptată pentru fiecare tip de mișcare.
// Este independentă de constantele aplicației pentru a detecta
// modificările accidentale ale prefixelor existente.
const movementCases = [
  ["handover", "P"],
  ["return", "R"],
  ["employeeTransfer", "TA"],
  ["stockroomTransfer", "TG"],
  ["locationTransfer", "TL"],
  ["projectTransfer", "TP"],
  ["responsibilityTransfer", "SR"],
];

// Simulăm o sesiune MongoDB.
const session = {
  inTransaction: () => true,
};

// Încărcăm serviciul folosind implementările reale ale
// utilitarelor și un serviciu de numerotare simulat.
function loadMovementNumberingService() {
  const calls = {
    preview: [],
    allocate: [],
  };

  const movementTypes = loadModule(
    "src/features/movements/constants/movementTypes.ts",
  );

  const isMovementType = loadModule(
    "src/features/movements/utils/isMovementType.ts",
    {
      "@/features/movements/constants/movementTypes": movementTypes,
    },
  );

  const counterId = loadModule(
    "src/features/movements/utils/getMovementCounterId.ts",
  );

  // Simulăm infrastructura de numerotare.
  const counterService = {
    previewDocumentId: async (id, prefix) => {
      calls.preview.push({ id, prefix });

      return `${prefix}0001`;
    },

    allocateDocumentId: async (id, prefix, receivedSession) => {
      calls.allocate.push({
        id,
        prefix,
        session: receivedSession,
      });

      return `${prefix}0001`;
    },
  };

  const service = loadModule(
    "src/features/movements/server/services/movementNumbering.service.ts",
    {
      // Simulăm protecția specifică mediului server Next.js.
      "server-only": {},

      "@/infrastructure/counters/services/counter.service": counterService,

      "@/features/movements/constants/movementTypes": movementTypes,

      "@/features/movements/utils/getMovementCounterId": counterId,

      "@/features/movements/utils/isMovementType": isMovementType,
      // Simulăm determinarea valorii inițiale fără acces la MongoDB.
      "@/features/movements/server/services/resolveMovementInitialSequence": {
        resolveMovementInitialSequence: async () => 0,
      },
    },
  );

  return { ...service, calls };
}

// ============================================================
// PREVIZUALIZAREA NUMERELOR DE DOCUMENT
// ============================================================

for (const [type, prefix] of movementCases) {
  test(`Previzualizarea folosește seria corectă pentru ${type}`, async () => {
    const service = loadMovementNumberingService();

    const result = await service.previewMovementId(type);

    assert.equal(result, `${prefix}0001`);
    assert.equal(service.calls.preview.length, 1);
    assert.equal(service.calls.preview[0].id, `movements.${type}`);
    assert.equal(service.calls.preview[0].prefix, prefix);
    assert.equal(service.calls.allocate.length, 0);
  });
}

// ============================================================
// ALOCAREA NUMERELOR DE DOCUMENT
// ============================================================

for (const [type, prefix] of movementCases) {
  test(`Alocarea folosește seria corectă pentru ${type}`, async () => {
    const service = loadMovementNumberingService();

    const result = await service.allocateMovementId(type, session);

    assert.equal(result, `${prefix}0001`);
    assert.equal(service.calls.allocate.length, 1);
    assert.equal(service.calls.allocate[0].id, `movements.${type}`);
    assert.equal(service.calls.allocate[0].prefix, prefix);
    assert.equal(service.calls.allocate[0].session, session);
    assert.equal(service.calls.preview.length, 0);
  });
}

// ============================================================
// VALIDAREA TIPURILOR DE MIȘCARE
// ============================================================

test("Previzualizarea respinge tipurile de mișcare invalide", async () => {
  const service = loadMovementNumberingService();

  const invalidTypes = [
    "",
    "unknown",
    "HANDOVER",
    "transfer",
    null,
    undefined,
    123,
    "__proto__",
    "constructor",
  ];

  for (const type of invalidTypes) {
    await assert.rejects(
      () => service.previewMovementId(type),
      /Tipul de mișcare este invalid/,
    );
  }

  assert.equal(service.calls.preview.length, 0);
});

test("Alocarea respinge tipurile de mișcare invalide", async () => {
  const service = loadMovementNumberingService();

  const invalidTypes = [
    "",
    "unknown",
    "HANDOVER",
    "transfer",
    null,
    undefined,
    123,
    "__proto__",
    "constructor",
  ];

  for (const type of invalidTypes) {
    await assert.rejects(
      () => service.allocateMovementId(type, session),
      /Tipul de mișcare este invalid/,
    );
  }

  assert.equal(service.calls.allocate.length, 0);
});

// ============================================================
// INTEGRITATEA SERIILOR DE NUMEROTARE
// ============================================================

test("Fiecare tip de mișcare utilizează un contor distinct", async () => {
  const service = loadMovementNumberingService();

  for (const [type] of movementCases) {
    await service.previewMovementId(type);
  }

  const counterIds = service.calls.preview.map((call) => call.id);

  assert.equal(new Set(counterIds).size, movementCases.length);
});

test("Fiecare tip de mișcare utilizează un prefix distinct", async () => {
  const service = loadMovementNumberingService();

  for (const [type] of movementCases) {
    await service.previewMovementId(type);
  }

  const prefixes = service.calls.preview.map((call) => call.prefix);

  assert.equal(new Set(prefixes).size, movementCases.length);
});

// Verificăm dacă toate tipurile de mișcări configurate
// în aplicație sunt acoperite de testele de numerotare.
test("Toate tipurile de mișcări au teste de numerotare", () => {
  const { MOVEMENT_TYPES } = loadModule(
    "src/features/movements/constants/movementTypes.ts",
  );

  const configuredTypes = Object.keys(MOVEMENT_TYPES).sort();

  const testedTypes = movementCases.map(([type]) => type).sort();

  assert.deepEqual(testedTypes, configuredTypes);
});
