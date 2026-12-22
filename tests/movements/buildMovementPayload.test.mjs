import assert from "node:assert/strict";
import { test } from "node:test";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția reală într-un context izolat.
const { buildMovementPayload } = loadModule(
  "src/features/movements/utils/buildMovementPayload.ts",
);

// Generăm un echipament fictiv pentru testare.
function createItem(overrides = {}) {
  return {
    equipmentId: "CIT00001",
    condition: "Bună",
    returnStatus: "",
    defectReason: "",
    notes: "",
    ...overrides,
  };
}

// Generăm valorile unui formular completat.
// Includem intenționat și câmpuri care trebuie eliminate.
function createForm(overrides = {}) {
  return {
    type: "handover",

    source: {
      employeeId: "E00001",
      stockroomId: "G001",
      projectId: "PR001",
      departmentId: "D001",
      locationId: "L001",
    },

    destination: {
      employeeId: "E00002",
      stockroomId: "G002",
      projectId: "PR002",
      departmentId: "D002",
      locationId: "L002",
    },

    items: [createItem()],

    notes: "Observații generale",

    ...overrides,
  };
}

// Verificăm structura unei predări.
test("Predare din gestiune către angajat", () => {
  const result = buildMovementPayload(createForm());

  assert.equal(result.type, "handover");
  assert.equal(result.source.stockroomId, "G001");
  assert.equal(result.destination.employeeId, "E00002");
  assert.equal(result.destination.projectId, "PR002");
  assert.equal(result.destination.departmentId, "D002");
  assert.equal(result.destination.locationId, "L002");

  assert.equal("employeeId" in result.source, false);
  assert.equal("stockroomId" in result.destination, false);
  assert.equal("returnStatus" in result.items[0], false);
});

// Verificăm returul unui echipament funcțional.
test("Retur disponibil în gestiune", () => {
  const result = buildMovementPayload(
    createForm({
      type: "return",
      items: [
        createItem({
          returnStatus: "Disponibil",
        }),
      ],
    }),
  );

  assert.equal(result.type, "return");
  assert.equal(result.source.employeeId, "E00001");
  assert.equal(result.destination.stockroomId, "G002");
  assert.equal(result.items[0].returnStatus, "Disponibil");

  assert.equal("defectReason" in result.items[0], false);
});

// Verificăm returul unui echipament defect.
test("Retur defect cu motiv individual", () => {
  const result = buildMovementPayload(
    createForm({
      type: "return",
      items: [
        createItem({
          returnStatus: "Defect",
          defectReason: "Display spart",
        }),
      ],
    }),
  );

  assert.equal(result.items[0].returnStatus, "Defect");
  assert.equal(result.items[0].defectReason, "Display spart");
});

// Verificăm returul mixt într-un singur document.
test("Retur cu echipamente disponibile și defecte", () => {
  const result = buildMovementPayload(
    createForm({
      type: "return",
      items: [
        createItem({
          equipmentId: "CIT00001",
          returnStatus: "Disponibil",
        }),
        createItem({
          equipmentId: "CIT00002",
          returnStatus: "Defect",
          defectReason: "Defecțiune alimentare",
        }),
      ],
    }),
  );

  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].returnStatus, "Disponibil");
  assert.equal(result.items[1].returnStatus, "Defect");

  assert.equal(result.items[1].defectReason, "Defecțiune alimentare");
});

// Verificăm transferul între angajați.
test("Transfer între angajați", () => {
  const result = buildMovementPayload(
    createForm({
      type: "employeeTransfer",
    }),
  );

  assert.equal(result.source.employeeId, "E00001");
  assert.equal(result.destination.employeeId, "E00002");

  assert.equal("stockroomId" in result.source, false);
  assert.equal("stockroomId" in result.destination, false);
});

// Verificăm transferul între gestiuni.
test("Transfer între gestiuni", () => {
  const result = buildMovementPayload(
    createForm({
      type: "stockroomTransfer",
    }),
  );

  assert.equal(result.source.stockroomId, "G001");
  assert.equal(result.destination.stockroomId, "G002");

  assert.equal("employeeId" in result.source, false);
  assert.equal("employeeId" in result.destination, false);
});

// Verificăm transferul între locații.
test("Transfer între locații", () => {
  const result = buildMovementPayload(
    createForm({
      type: "locationTransfer",
    }),
  );

  assert.equal(result.source.locationId, "L001");
  assert.equal(result.destination.locationId, "L002");

  // Destinația trebuie să conțină exclusiv locația nouă.
  assert.deepEqual(Object.keys(result.destination), ["locationId"]);
});

// Verificăm transferul între proiecte.
test("Transfer între proiecte", () => {
  const result = buildMovementPayload(
    createForm({
      type: "projectTransfer",
    }),
  );

  assert.equal(result.source.projectId, "PR001");
  assert.equal(result.destination.projectId, "PR002");

  // Destinația trebuie să conțină exclusiv proiectul nou.
  assert.deepEqual(Object.keys(result.destination), ["projectId"]);
});

// Verificăm selectarea obligatorie a operațiunii.
test("Tipul mișcării este obligatoriu", () => {
  assert.throws(
    () => buildMovementPayload(createForm({ type: "" })),
    /Selectează tipul de mișcare/,
  );
});

// Verificăm respingerea unei operațiuni necunoscute.
test("Tipul de mișcare necunoscut este respins", () => {
  assert.throws(
    () => buildMovementPayload(createForm({ type: "invalid" })),
    /Tipul de mișcare este invalid/,
  );
});

// Verificăm existența echipamentelor.
test("Documentul fără echipamente este respins", () => {
  assert.throws(
    () => buildMovementPayload(createForm({ items: [] })),
    /Adaugă cel puțin un echipament/,
  );
});

// Verificăm identificatorii goi.
test("Echipamentele fără identificator sunt respinse", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          items: [createItem({ equipmentId: "   " })],
        }),
      ),
    /fără identificator/,
  );
});

// Verificăm duplicatele inclusiv după eliminarea spațiilor.
test("Echipamentele duplicate sunt respinse", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          items: [
            createItem({ equipmentId: "CIT00001" }),
            createItem({ equipmentId: " CIT00001 " }),
          ],
        }),
      ),
    /Același echipament/,
  );
});

// Verificăm obligativitatea statusului la retur.
test("Returul fără status este respins", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          type: "return",
          items: [createItem()],
        }),
      ),
    /Selectează statusul/,
  );
});

// Verificăm obligativitatea motivului pentru defect.
test("Returul defect fără explicație este respins", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          type: "return",
          items: [
            createItem({
              returnStatus: "Defect",
              defectReason: "   ",
            }),
          ],
        }),
      ),
    /Specifică motivul defectului/,
  );
});

// Verificăm respingerea statusurilor nepermise la retur.
test("Statusul de retur invalid este respins", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          type: "return",
          items: [
            createItem({
              returnStatus: "Casat",
            }),
          ],
        }),
      ),
    /Statusul de retur este invalid/,
  );
});

// Verificăm normalizarea textelor.
test("Spațiile inutile sunt eliminate", () => {
  const result = buildMovementPayload(
    createForm({
      notes: "  Observații generale  ",
      items: [
        createItem({
          equipmentId: " CIT00001 ",
          condition: " Bună ",
          notes: " Cu încărcător ",
        }),
      ],
    }),
  );

  assert.equal(result.notes, "Observații generale");
  assert.equal(result.items[0].equipmentId, "CIT00001");
  assert.equal(result.items[0].condition, "Bună");
  assert.equal(result.items[0].notes, "Cu încărcător");
});

// Verificăm eliminarea proprietăților generate pe server.
test("Câmpurile interne nu sunt transmise către API", () => {
  const result = buildMovementPayload(
    createForm({
      id: "P9999",
      createdBy: "U99999",
      operationId: "test",
      createdAt: "2026-01-01",
      items: [
        createItem({
          snapshot: {
            model: "Model modificat",
          },
        }),
      ],
    }),
  );

  assert.equal("id" in result, false);
  assert.equal("createdBy" in result, false);
  assert.equal("operationId" in result, false);
  assert.equal("createdAt" in result, false);
  assert.equal("snapshot" in result.items[0], false);
});
