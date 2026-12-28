import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "./loadModule.mjs";

// Verificăm configurarea repository-urilor care utilizează
// funcția comună de identificare a entităților după denumire.
export function testEntityIdLookup({
  repositoryPath,
  modelPath,
  functionName,
  kind,
}) {
  // Pregătim dependențele simulate pentru fiecare test.
  function fixture() {
    const currentModel = {};
    const legacyModel = {};
    const calls = [];

    const expectedIds = ["ID001", "ID002"];

    let simulatedError = null;

    // Simulăm funcția comună și memorăm argumentele primite.
    async function findEntityIdsByName(options) {
      calls.push(options);

      if (simulatedError) {
        throw simulatedError;
      }

      return expectedIds;
    }

    // Încărcăm repository-ul cu dependențele simulate.
    const repository = loadModule(repositoryPath, {
      [modelPath]: {
        __esModule: true,
        default: currentModel,
      },

      "@/infrastructure/database/legacyUnit.model": {
        __esModule: true,
        default: legacyModel,
      },

      "@/shared/server/repositories/findEntityIdsByName": {
        findEntityIdsByName,
      },

      "@/shared/server/repositories/findEntitiesByIds": {
        findEntitiesByIds() {
          throw new Error(
            "Căutarea după identificatori nu este așteptată în acest test.",
          );
        },
      },
    });

    return {
      find: repository[functionName],
      currentModel,
      legacyModel,
      calls,
      expectedIds,

      simulateError(error) {
        simulatedError = error;
      },
    };
  }

  // ============================================================
  // CONFIGURAREA REPOSITORY-ULUI
  // ============================================================

  test(`${functionName} transmite denumirea primită`, async () => {
    const f = fixture();

    await f.find("Entitate Test");

    assert.equal(f.calls[0].name, "Entitate Test");
  });

  test(`${functionName} transmite modelul colecției actuale`, async () => {
    const f = fixture();

    await f.find("Test");

    assert.strictEqual(f.calls[0].model, f.currentModel);
  });

  test(`${functionName} transmite modelul colecției istorice`, async () => {
    const f = fixture();

    await f.find("Test");

    assert.strictEqual(f.calls[0].legacyModel, f.legacyModel);
  });

  test(`${functionName} transmite tipul ${kind}`, async () => {
    const f = fixture();

    await f.find("Test");

    assert.equal(f.calls[0].kind, kind);
  });

  test(`${functionName} apelează funcția comună o singură dată`, async () => {
    const f = fixture();

    await f.find("Test");

    assert.equal(f.calls.length, 1);
  });

  // ============================================================
  // REZULTATE ȘI ERORI
  // ============================================================

  test(`${functionName} returnează identificatorii primiți`, async () => {
    const f = fixture();

    const result = await f.find("Test");

    assert.deepEqual(result, f.expectedIds);
  });

  test(`${functionName} propagă erorile funcției comune`, async () => {
    const f = fixture();

    f.simulateError(new Error("Eroare simulată"));

    await assert.rejects(f.find("Test"), /Eroare simulată/);
  });
}
