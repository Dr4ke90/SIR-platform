import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { createFindModel } from "../helpers/createFindModel.mjs";

// Încărcăm implementarea reală.
const { findEntitiesByIds } = loadModule(
  "src/shared/server/repositories/findEntitiesByIds.ts",
);

// Proiecția minimală utilizată în teste.
const projection = Object.freeze({
  _id: 0,
  id: 1,
  name: 1,
});

// ============================================================
// IDENTIFICATORI ȘI NORMALIZARE
// ============================================================

test("Nu execută interogări pentru o listă goală", async () => {
  const { model, calls } = createFindModel();

  const result = await findEntitiesByIds({
    ids: [],
    model,
    projection,
  });

  assert.equal(result.length, 0);
  assert.equal(calls.length, 0);
});

test("Ignoră identificatorii invalizi", async () => {
  const { model, calls } = createFindModel();

  await findEntitiesByIds({
    ids: ["", "   ", null, undefined, 123, false],
    model,
    projection,
  });

  assert.equal(calls.length, 0);
});

test("Elimină spațiile din identificatori", async () => {
  const { model, calls } = createFindModel();

  await findEntitiesByIds({
    ids: [" A001 ", " B002 "],
    model,
    projection,
  });

  assert.deepEqual(calls[0].filter, {
    id: { $in: ["A001", "B002"] },
  });
});

test("Elimină identificatorii duplicați", async () => {
  const { model, calls } = createFindModel();

  await findEntitiesByIds({
    ids: ["A001", "A001", " A001 ", "B002"],
    model,
    projection,
  });

  assert.deepEqual(calls[0].filter.id.$in, ["A001", "B002"]);
});

test("Nu modifică lista originală", async () => {
  const { model } = createFindModel();

  const ids = Object.freeze([" A001 ", "A001", "B002"]);

  await findEntitiesByIds({
    ids,
    model,
    projection,
  });

  assert.deepEqual(ids, [" A001 ", "A001", "B002"]);
});

// ============================================================
// EXECUTAREA INTEROGĂRILOR
// ============================================================

test("Execută o singură interogare pentru mai multe entități", async () => {
  const { model, calls } = createFindModel();

  const ids = Array.from({ length: 100 }, (_, index) => `TEST${index}`);

  await findEntitiesByIds({
    ids,
    model,
    projection,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].filter.id.$in.length, 100);
});

test("Transmite proiecția minimală către model", async () => {
  const { model, calls } = createFindModel();

  await findEntitiesByIds({
    ids: ["A001"],
    model,
    projection,
  });

  assert.deepEqual(calls[0].projection, projection);
});

test("Utilizează lean și exec", async () => {
  const { model, calls } = createFindModel();

  await findEntitiesByIds({
    ids: ["A001"],
    model,
    projection,
  });

  assert.equal(calls[0].lean, true);
  assert.equal(calls[0].exec, true);
});

test("Returnează entitățile identificate", async () => {
  const records = [
    { id: "A001", name: "Test A" },
    { id: "B002", name: "Test B" },
  ];

  const { model } = createFindModel(records);

  const result = await findEntitiesByIds({
    ids: ["A001", "B002"],
    model,
    projection,
  });

  assert.deepEqual(result, records);
});

test("Returnează o listă goală dacă nu există rezultate", async () => {
  const { model } = createFindModel();

  const result = await findEntitiesByIds({
    ids: ["UNKNOWN"],
    model,
    projection,
  });

  assert.equal(result.length, 0);
});

// ============================================================
// COMPATIBILITATE CU ENTITĂȚILE ISTORICE
// ============================================================

test("Interoghează colecția principală și colecția istorică", async () => {
  const current = createFindModel();
  const legacy = createFindModel();

  await findEntitiesByIds({
    ids: ["D001"],
    model: current.model,
    projection,
    legacy: {
      model: legacy.model,
      kind: "departments",
    },
  });

  assert.equal(current.calls.length, 1);
  assert.equal(legacy.calls.length, 1);
});

test("Aplică filtrul kind exclusiv colecției istorice", async () => {
  const current = createFindModel();
  const legacy = createFindModel();

  await findEntitiesByIds({
    ids: ["D001"],
    model: current.model,
    projection,
    legacy: {
      model: legacy.model,
      kind: "departments",
    },
  });

  assert.deepEqual(current.calls[0].filter, {
    id: { $in: ["D001"] },
  });

  assert.deepEqual(legacy.calls[0].filter, {
    id: { $in: ["D001"] },
    kind: "departments",
  });
});

test("Combină entitățile actuale și istorice", async () => {
  const current = createFindModel([{ id: "D001", name: "Departament actual" }]);

  const legacy = createFindModel([{ id: "D002", name: "Departament istoric" }]);

  const result = await findEntitiesByIds({
    ids: ["D001", "D002"],
    model: current.model,
    projection,
    legacy: {
      model: legacy.model,
      kind: "departments",
    },
  });

  assert.equal(result.length, 2);

  assert.deepEqual(Array.from(result, (item) => item.id).sort(), [
    "D001",
    "D002",
  ]);
});

test("Înregistrarea actuală are prioritate asupra celei istorice", async () => {
  const current = createFindModel([{ id: "D001", name: "Denumire actuală" }]);

  const legacy = createFindModel([{ id: "D001", name: "Denumire veche" }]);

  const result = await findEntitiesByIds({
    ids: ["D001"],
    model: current.model,
    projection,
    legacy: {
      model: legacy.model,
      kind: "departments",
    },
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Denumire actuală");
});

test("Nu interoghează nicio colecție pentru identificatori goi", async () => {
  const current = createFindModel();
  const legacy = createFindModel();

  await findEntitiesByIds({
    ids: [],
    model: current.model,
    projection,
    legacy: {
      model: legacy.model,
      kind: "locations",
    },
  });

  assert.equal(current.calls.length, 0);
  assert.equal(legacy.calls.length, 0);
});

// ============================================================
// PROPAGAREA ERORILOR
// ============================================================

test("Propagă erorile modelului principal", async () => {
  const error = new Error("Eroare simulată MongoDB");

  const model = {
    find() {
      return {
        lean() {
          return this;
        },
        async exec() {
          throw error;
        },
      };
    },
  };

  await assert.rejects(
    findEntitiesByIds({
      ids: ["A001"],
      model,
      projection,
    }),
    (receivedError) => receivedError === error,
  );
});
