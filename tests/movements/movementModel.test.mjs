import assert from "node:assert/strict";
import { test } from "node:test";

import { loadMovementModel } from "../helpers/loadMovementModel.mjs";

import {
  createEmployeeParty,
  createStockroomParty,
  createMovementItem,
  createHandover,
  createReturn,
  createEmployeeTransfer,
  createStockroomTransfer,
  createLocationTransfer,
  createProjectTransfer,
} from "./fixtures/movementFixtures.mjs";

// Încărcăm modelul Mongoose într-un context izolat.
const Movement = loadMovementModel();

// Verificăm dacă documentul este respins din cauza
// proprietății specificate în scenariul de testare.
async function assertInvalid(data, field) {
  const document = new Movement(data);

  await assert.rejects(document.validate(), (error) => {
    assert.equal(error.name, "ValidationError");

    assert.ok(
      Object.hasOwn(error.errors, field),
      `Lipsește eroarea pentru ${field}. Câmpuri invalide: ${Object.keys(
        error.errors,
      ).join(", ")}`,
    );

    return true;
  });
}

// ==========================================================
// DOCUMENTE VALIDE
// ==========================================================

// Verificăm toate tipurile de mișcări acceptate.
const validMovements = [
  ["Predare", createHandover],
  ["Retur", createReturn],
  ["Transfer între angajați", createEmployeeTransfer],
  ["Transfer între gestiuni", createStockroomTransfer],
  ["Transfer între locații", createLocationTransfer],
  ["Transfer între proiecte", createProjectTransfer],
];

for (const [name, createMovement] of validMovements) {
  test(`${name} — document valid`, async () => {
    const data = createMovement();
    const document = new Movement(data);

    await document.validate();

    assert.equal(document.id, data.id);
    assert.equal(document.type, data.type);
    assert.equal(document.items.length, 1);
    assert.equal(document.source.kind, data.source.kind);
    assert.equal(document.destination.kind, data.destination.kind);
  });
}

// ==========================================================
// IDENTIFICAREA DOCUMENTELOR
// ==========================================================

test("Documentul fără identificator este respins", async () => {
  await assertInvalid(createHandover({ id: undefined }), "id");
});

test("Prefixul incompatibil cu operațiunea este respins", async () => {
  await assertInvalid(createHandover({ id: "R0001" }), "id");
});

test("Identificatorii cu format invalid sunt respinși", async () => {
  const invalidIds = ["P1", "P001", "P0000", "P-0001", "PABCD", "P0001A"];

  for (const id of invalidIds) {
    await assertInvalid(createHandover({ id }), "id");
  }
});

test("Numerotarea permite depășirea valorii 9999", async () => {
  const document = new Movement(createHandover({ id: "P10000" }));

  await document.validate();

  assert.equal(document.id, "P10000");
});

test("Tipul necunoscut de mișcare este respins", async () => {
  await assertInvalid(createHandover({ type: "unknown" }), "type");
});

test("Identificatorul operațiunii este obligatoriu", async () => {
  await assertInvalid(
    createHandover({ operationId: undefined }),
    "operationId",
  );
});

// ==========================================================
// PARTICIPANȚII LA MIȘCARE
// ==========================================================

test("Predarea trebuie să pornească dintr-o gestiune", async () => {
  await assertInvalid(
    createHandover({
      source: createEmployeeParty(),
    }),
    "destination",
  );
});

test("Returul trebuie să aibă ca destinație o gestiune", async () => {
  await assertInvalid(
    createReturn({
      destination: createEmployeeParty(),
    }),
    "destination",
  );
});

test("Transferul către același angajat este respins", async () => {
  await assertInvalid(
    createEmployeeTransfer({
      destination: createEmployeeParty(),
    }),
    "destination",
  );
});

test("Transferul către aceeași gestiune este respins", async () => {
  await assertInvalid(
    createStockroomTransfer({
      destination: createStockroomParty(),
    }),
    "destination",
  );
});

test("Transferul către aceeași locație este respins", async () => {
  await assertInvalid(
    createLocationTransfer({
      destination: createEmployeeParty(),
    }),
    "destination",
  );
});

test("Transferul către același proiect este respins", async () => {
  await assertInvalid(
    createProjectTransfer({
      destination: createEmployeeParty(),
    }),
    "destination",
  );
});

test("Transferul locației păstrează responsabilul", async () => {
  const data = createLocationTransfer();

  data.destination.employeeId = "E00099";

  await assertInvalid(data, "destination");
});

test("Transferul proiectului păstrează locația", async () => {
  const data = createProjectTransfer();

  data.destination.locationId = "L099";

  await assertInvalid(data, "destination");
});

// ==========================================================
// ECHIPAMENTELE DOCUMENTULUI
// ==========================================================

test("Documentul fără echipamente este respins", async () => {
  await assertInvalid(createHandover({ items: [] }), "items");
});

test("Echipamentele duplicate sunt respinse", async () => {
  await assertInvalid(
    createHandover({
      items: [createMovementItem(), createMovementItem()],
    }),
    "items",
  );
});

test("Starea fizică a echipamentului este obligatorie", async () => {
  await assertInvalid(
    createHandover({
      items: [
        createMovementItem({
          condition: "",
        }),
      ],
    }),
    "items.0.condition",
  );
});

test("Snapshot-ul echipamentului este obligatoriu", async () => {
  await assertInvalid(
    createHandover({
      items: [
        createMovementItem({
          snapshot: undefined,
        }),
      ],
    }),
    "items.0.snapshot",
  );
});

// ==========================================================
// VALIDAREA RETURURILOR
// ==========================================================

test("Returul necesită status pentru fiecare echipament", async () => {
  await assertInvalid(
    createReturn({
      items: [createMovementItem()],
    }),
    "items.0.returnStatus",
  );
});

test("Returul defect fără motiv este respins", async () => {
  await assertInvalid(
    createReturn({
      items: [
        createMovementItem({
          returnStatus: "Defect",
        }),
      ],
    }),
    "items.0.defectReason",
  );
});

test("Motivul defectului nu poate conține doar spații", async () => {
  await assertInvalid(
    createReturn({
      items: [
        createMovementItem({
          returnStatus: "Defect",
          defectReason: "   ",
        }),
      ],
    }),
    "items.0.defectReason",
  );
});

test("Returul disponibil nu acceptă motiv de defect", async () => {
  await assertInvalid(
    createReturn({
      items: [
        createMovementItem({
          returnStatus: "Disponibil",
          defectReason: "Motiv nepermis",
        }),
      ],
    }),
    "items.0.defectReason",
  );
});

test("Statusurile de retur nepermise sunt respinse", async () => {
  await assertInvalid(
    createReturn({
      items: [
        createMovementItem({
          returnStatus: "Casat",
        }),
      ],
    }),
    "items.0.returnStatus",
  );
});

test("Predarea nu acceptă proprietăți specifice returului", async () => {
  await assertInvalid(
    createHandover({
      items: [
        createMovementItem({
          returnStatus: "Disponibil",
        }),
      ],
    }),
    "items.0",
  );
});

test("Returul mixt este acceptat", async () => {
  const document = new Movement(
    createReturn({
      items: [
        createMovementItem({
          equipmentId: "CIT00001",
          returnStatus: "Disponibil",
        }),
        createMovementItem({
          equipmentId: "CIT00002",
          returnStatus: "Defect",
          defectReason: "Display spart",
        }),
      ],
    }),
  );

  await document.validate();

  assert.equal(document.items.length, 2);

  assert.equal(document.items[0].returnStatus, "Disponibil");

  assert.equal(document.items[1].returnStatus, "Defect");
});

// ==========================================================
// SNAPSHOT-URI ȘI DISCRIMINATORI
// ==========================================================

test("Snapshot-ul gestionarului este obligatoriu", async () => {
  await assertInvalid(
    createHandover({
      source: createStockroomParty({
        snapshot: undefined,
      }),
    }),
    "source.snapshot",
  );
});

test("Snapshot-ul angajatului este obligatoriu", async () => {
  await assertInvalid(
    createHandover({
      destination: createEmployeeParty({
        snapshot: undefined,
      }),
    }),
    "destination.snapshot",
  );
});

test("Discriminatorii păstrează proprietățile participanților", async () => {
  const document = new Movement(createHandover());

  await document.validate();

  assert.equal(document.source.stockroomId, "G001");
  assert.equal(document.source.managerId, "E00010");

  assert.equal(document.source.snapshot.stockroomName, "Rezervă IT");

  assert.equal(document.destination.employeeId, "E00001");

  assert.equal(document.destination.snapshot.employeeName, "Angajat Test A");
});

// ==========================================================
// INFORMAȚIILE CREATORULUI
// ==========================================================

test("Identificatorul creatorului este obligatoriu", async () => {
  await assertInvalid(createHandover({ createdBy: undefined }), "createdBy");
});

test("Numele creatorului este obligatoriu", async () => {
  await assertInvalid(
    createHandover({ createdByName: undefined }),
    "createdByName",
  );
});
