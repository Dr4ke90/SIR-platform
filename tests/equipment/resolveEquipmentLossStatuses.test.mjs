import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Utilizăm implementarea reală a regulilor de recuperare.
const statusModule = loadModule(
  "src/features/equipment/utils/getStatusBeforeLoss.ts",
);

// ============================================================
// CONFIGURAREA DEPENDENȚELOR SIMULATE
// ============================================================

function fixture(records = []) {
  const calls = [];

  const { resolveEquipmentLossStatuses } = loadModule(
    "src/features/equipment/server/services/resolveEquipmentLossStatuses.ts",
    {
      "@/features/equipment/utils/getStatusBeforeLoss": statusModule,

      "@/features/equipment/server/repositories/equipmentRepo": {
        // Simulăm citirea istoricului fără conexiune la MongoDB.
        async getEquipmentLossHistory(ids) {
          calls.push([...ids]);

          if (records instanceof Error) {
            throw records;
          }

          return records.filter((record) => ids.includes(record.id));
        },
      },
    },
  );

  return {
    calls,
    resolve: resolveEquipmentLossStatuses,
  };
}

// Construim un echipament sintetic declarat pierdut.
function createLostEquipment(id, previousStatus) {
  return {
    id,
    stockStatus: "Pierdut",
    stockHistory: [
      {
        action: "Declarare pierdere",
        from: previousStatus,
        to: "Pierdut",
      },
    ],
  };
}

// ============================================================
// OPTIMIZAREA INTEROGĂRILOR
// ============================================================

test("Nu execută interogări pentru o pagină goală", async () => {
  const f = fixture();

  const result = await f.resolve([]);

  assert.equal(result.size, 0);
  assert.equal(f.calls.length, 0);
});

test("Nu execută interogări dacă nu există echipamente pierdute", async () => {
  const f = fixture();

  const result = await f.resolve([
    { id: "A", stockStatus: "Disponibil" },
    { id: "B", stockStatus: "Atribuit" },
    { id: "C", stockStatus: "Defect" },
    { id: "D", stockStatus: "Casat" },
  ]);

  assert.equal(result.size, 0);
  assert.equal(f.calls.length, 0);
});

test("Solicită exclusiv identificatorii echipamentelor pierdute", async () => {
  const f = fixture();

  await f.resolve([
    { id: "A", stockStatus: "Disponibil" },
    { id: "B", stockStatus: "Pierdut" },
    { id: "C", stockStatus: "Atribuit" },
    { id: "D", stockStatus: "Pierdut" },
  ]);

  assert.deepEqual(f.calls, [["B", "D"]]);
});

test("Elimină identificatorii duplicați", async () => {
  const f = fixture();

  await f.resolve([
    { id: "A", stockStatus: "Pierdut" },
    { id: "A", stockStatus: "Pierdut" },
  ]);

  assert.deepEqual(f.calls, [["A"]]);
});

// ============================================================
// RECUPERAREA STATUSURILOR PERMISE
// ============================================================

for (const status of ["Disponibil", "Atribuit", "Defect", "De casat"]) {
  test(`Recuperează statusul anterior ${status}`, async () => {
    const item = createLostEquipment("A", status);

    const f = fixture([item]);

    const result = await f.resolve([item]);

    assert.equal(result.get("A"), status);
  });
}

// ============================================================
// PROTECȚIA ISTORICULUI
// ============================================================

test("Returnează null pentru un istoric absent", async () => {
  const item = {
    id: "A",
    stockStatus: "Pierdut",
  };

  const f = fixture([item]);

  const result = await f.resolve([item]);

  assert.equal(result.get("A"), null);
});

test("Respinge recuperarea unui status incompatibil", async () => {
  const item = createLostEquipment("A", "Casat");

  const f = fixture([item]);

  const result = await f.resolve([item]);

  assert.equal(result.get("A"), null);
});

test("Utilizează cea mai recentă declarare a pierderii", async () => {
  const item = {
    id: "A",
    stockStatus: "Pierdut",
    stockHistory: [
      {
        action: "Declarare pierdere",
        from: "Disponibil",
        to: "Pierdut",
      },
      {
        action: "Recuperare echipament",
        from: "Pierdut",
        to: "Disponibil",
      },
      {
        action: "Declarare pierdere",
        from: "Defect",
        to: "Pierdut",
      },
    ],
  };

  const f = fixture([item]);

  const result = await f.resolve([item]);

  assert.equal(result.get("A"), "Defect");
});

test("Nu inventează statusul unui document dispărut", async () => {
  const f = fixture([]);

  const result = await f.resolve([{ id: "A", stockStatus: "Pierdut" }]);

  assert.equal(result.has("A"), false);
});

// ============================================================
// PROPAGAREA ERORILOR
// ============================================================

test("Propagă erorile repository-ului", async () => {
  const error = new Error("Eroare simulată");

  const f = fixture(error);

  await assert.rejects(
    f.resolve([{ id: "A", stockStatus: "Pierdut" }]),
    (receivedError) => receivedError === error,
  );
});
