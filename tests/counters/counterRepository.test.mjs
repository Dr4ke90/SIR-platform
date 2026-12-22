import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Simulăm modelul Mongoose și memorăm apelurile
// pentru a verifica interogările construite de repository.
function loadCounterRepository(result = null) {
  const calls = {
    findById: [],
    findOneAndUpdate: [],
    select: [],
  };

  const CounterModel = {
    findById(id) {
      calls.findById.push(id);

      return {
        select(fields) {
          calls.select.push(fields);

          return {
            lean: async () => result,
          };
        },
      };
    },

    findOneAndUpdate(filter, update, options) {
      calls.findOneAndUpdate.push({
        filter,
        update,
        options,
      });

      return {
        lean: async () => result,
      };
    },
  };

  const repository = loadModule(
    "src/infrastructure/counters/repositories/counter.repository.ts",
    {
      "@/infrastructure/counters/models/counter.model": {
        __esModule: true,
        default: CounterModel,
      },
    },
  );

  return { ...repository, calls };
}

// Simulăm sesiunea transmisă repository-ului.
const session = {
  inTransaction: () => true,
};

// ============================================================
// CITIREA CONTORULUI
// ============================================================

test("Returnează valoarea curentă a contorului", async () => {
  const repository = loadCounterRepository({ sequence: 557 });

  const result = await repository.getCurrentSequence("movements.handover");

  assert.equal(result, 557);
  assert.equal(repository.calls.findById[0], "movements.handover");
});

test("Returnează null pentru un contor inexistent", async () => {
  const repository = loadCounterRepository();

  const result = await repository.getCurrentSequence("movements.return");

  assert.equal(result, null);
});

test("Păstrează valoarea zero pentru un contor nou", async () => {
  const repository = loadCounterRepository({ sequence: 0 });

  const result = await repository.getCurrentSequence(
    "movements.employeeTransfer",
  );

  assert.equal(result, 0);
});

test("Solicită doar câmpul sequence la citire", async () => {
  const repository = loadCounterRepository({ sequence: 10 });

  await repository.getCurrentSequence("movements.handover");

  assert.equal(repository.calls.select[0], "sequence");
});

test("Citirea contorului nu execută actualizări", async () => {
  const repository = loadCounterRepository({ sequence: 10 });

  await repository.getCurrentSequence("movements.handover");

  assert.equal(repository.calls.findOneAndUpdate.length, 0);
});

// ============================================================
// INCREMENTAREA CONTORULUI
// ============================================================

test("Returnează valoarea incrementată a contorului", async () => {
  const repository = loadCounterRepository({ sequence: 558 });

  const result = await repository.incrementSequence(
    "movements.handover",
    session,
  );

  assert.equal(result, 558);
  assert.equal(repository.calls.findOneAndUpdate.length, 1);
});

test("Folosește operatorul atomic $inc cu valoarea 1", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.handover", session);

  const { update } = repository.calls.findOneAndUpdate[0];

  assert.equal(update.$inc.sequence, 1);
  assert.equal(Object.keys(update).length, 1);
});

test("Incrementează doar contorul solicitat", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.return", session);

  const { filter } = repository.calls.findOneAndUpdate[0];

  assert.equal(filter._id, "movements.return");
});

test("Transmite sesiunea MongoDB primită", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.handover", session);

  const { options } = repository.calls.findOneAndUpdate[0];

  assert.equal(options.session, session);
});

test("Solicită documentul actualizat după incrementare", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.handover", session);

  const { options } = repository.calls.findOneAndUpdate[0];

  assert.equal(options.new, true);
  assert.equal(options.projection.sequence, 1);
});

test("Nu permite crearea automată a unui contor", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.handover", session);

  const { options } = repository.calls.findOneAndUpdate[0];

  assert.equal(options.upsert, false);
});

test("Filtrul exclude valorile negative și limita numerică", async () => {
  const repository = loadCounterRepository({ sequence: 11 });

  await repository.incrementSequence("movements.handover", session);

  const { filter } = repository.calls.findOneAndUpdate[0];

  assert.equal(filter.sequence.$gte, 0);
  assert.equal(filter.sequence.$lt, Number.MAX_SAFE_INTEGER);
});

test("Aruncă eroare dacă incrementarea nu găsește un contor eligibil", async () => {
  const repository = loadCounterRepository();

  await assert.rejects(
    () => repository.incrementSequence("movements.handover", session),
    /nu este inițializat sau a atins limita maximă/,
  );
});
