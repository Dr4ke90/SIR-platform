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
    assignmentMode: "",
    returnStatus: "",
    defectReason: "",
    notes: "",
    ...overrides,
  };
}

// Generăm un echipament pregătit pentru predare.
function createHandoverItem(overrides = {}) {
  return createItem({
    assignmentMode: "mobile",
    ...overrides,
  });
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

    // Formularul implicit este o predare.
    items: [
      (overrides.type ?? "handover") === "handover"
        ? createHandoverItem()
        : createItem(),
    ],

    notes: "Observații generale",

    ...overrides,
  };
}

test("Construiește predarea între două persoane", () => {
  const result = buildMovementPayload(createForm());

  assert.equal(result.type, "handover");

  // Persoana care predă este identificată exclusiv prin ID.
  assert.deepEqual({ ...result.source }, { employeeId: "E00001" });

  // Primitorul păstrează proiectul selectat.
  assert.equal(result.destination.employeeId, "E00002");
  assert.equal(result.destination.projectId, "PR002");

  // Gestiunile sunt determinate exclusiv pe server.
  assert.equal("stockroomId" in result.source, false);
  assert.equal("stockroomId" in result.destination, false);

  // Excludem proprietățile organizaționale suplimentare.
  assert.equal("departmentId" in result.destination, false);
  assert.equal("locationId" in result.destination, false);

  // Verificăm proprietățile specifice predării.
  assert.equal(result.items[0].assignmentMode, "mobile");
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

  assert.equal("departmentId" in result.destination, false);
  assert.equal("locationId" in result.destination, false);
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
        createHandoverItem({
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
        createHandoverItem({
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

// ============================================================
// MODUL DE ALOCARE LA PREDARE
// ============================================================

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Frontend-ul transmite alocarea ${assignmentMode}`, () => {
    const result = buildMovementPayload(
      createForm({
        items: [createHandoverItem({ assignmentMode })],
      }),
    );

    assert.equal(result.type, "handover");
    assert.equal(result.items[0].assignmentMode, assignmentMode);
  });
}

// Verificăm păstrarea alocării individuale.
test("Frontend-ul transmite corect alocările mixte", () => {
  const result = buildMovementPayload(
    createForm({
      items: [
        createHandoverItem({
          equipmentId: "CIT00001",
          assignmentMode: "mobile",
        }),
        createHandoverItem({
          equipmentId: "CIT00002",
          assignmentMode: "fixed",
        }),
        createHandoverItem({
          equipmentId: "CTB00001",
          assignmentMode: "mobile",
        }),
      ],
    }),
  );

  assert.equal(result.items.length, 3);

  assert.equal(result.items[0].assignmentMode, "mobile");
  assert.equal(result.items[1].assignmentMode, "fixed");
  assert.equal(result.items[2].assignmentMode, "mobile");
});

// Verificăm respingerea alocărilor invalide.
for (const assignmentMode of [
  "",
  undefined,
  null,
  "personal",
  "Mobilă",
  "Fixă",
  "MOBILE",
  "FIXED",
  123,
  true,
]) {
  test(`Frontend-ul respinge alocarea ${JSON.stringify(assignmentMode)}`, () => {
    assert.throws(
      () =>
        buildMovementPayload(
          createForm({
            items: [createHandoverItem({ assignmentMode })],
          }),
        ),
      /Selectează modul de alocare/,
    );
  });
}

// Identificăm echipamentul pentru care lipsește alocarea.
test("Mesajul de eroare identifică echipamentul fără alocare", () => {
  assert.throws(
    () =>
      buildMovementPayload(
        createForm({
          items: [
            createHandoverItem({
              equipmentId: "CIT00001",
            }),
            createItem({
              equipmentId: "CIT00002",
            }),
          ],
        }),
      ),
    /CIT00002/,
  );
});

// ============================================================
// EXCLUDEREA ALOCĂRII DIN CELELALTE MIȘCĂRI
// ============================================================

// Simulăm o valoare rămasă în formular după schimbarea
// tipului de mișcare de către utilizator.
for (const type of [
  "return",
  "employeeTransfer",
  "stockroomTransfer",
  "locationTransfer",
  "projectTransfer",
  "responsibilityTransfer",
]) {
  for (const assignmentMode of ["mobile", "fixed"]) {
    test(`Frontend-ul exclude alocarea ${assignmentMode} la ${type}`, () => {
      const result = buildMovementPayload(
        createForm({
          type,
          items: [
            createItem({
              assignmentMode,
              returnStatus: type === "return" ? "Disponibil" : "",
            }),
          ],
        }),
      );

      assert.equal(Object.hasOwn(result.items[0], "assignmentMode"), false);
    });
  }
}

// ============================================================
// INTEGRITATEA FORMULARULUI
// ============================================================

test("Construirea cererii nu modifică formularul original", () => {
  const form = createForm({
    items: [
      createHandoverItem({
        equipmentId: " CIT00001 ",
        assignmentMode: "fixed",
        notes: " Observații test ",
      }),
    ],
  });

  const original = structuredClone(form);

  buildMovementPayload(form);

  assert.deepEqual(form, original);
});

// ============================================================
// SCHIMBAREA RESPONSABILULUI
// ============================================================

// Verificăm structura cererii generate pentru SR.
test("SR construiește corect cererea de schimbare a responsabilului", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
    }),
  );

  assert.equal(result.type, "responsibilityTransfer");

  assert.deepEqual(structuredClone(result.source), {
    employeeId: "E00001",
    projectId: "PR001",
  });

  assert.deepEqual(structuredClone(result.destination), {
    employeeId: "E00002",
  });

  assert.equal(result.items.length, 1);
  assert.equal(result.notes, "Observații generale");
});

// Verificăm eliminarea proprietăților organizaționale
// din destinația procesului-verbal.
test("SR transmite exclusiv identificatorul noului responsabil", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
      destination: {
        employeeId: "E00002",
        projectId: "PR999",
        departmentId: "D999",
        locationId: "L999",
        stockroomId: "G999",
      },
    }),
  );

  assert.deepEqual(Object.keys(result.destination), ["employeeId"]);

  assert.equal(result.destination.employeeId, "E00002");
});

// Verificăm proprietățile permise pentru responsabilul actual.
test("SR transmite exclusiv responsabilul actual și proiectul sursă", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
    }),
  );

  assert.deepEqual(Object.keys(result.source).sort(), [
    "employeeId",
    "projectId",
  ]);
});

// Verificăm schimbarea responsabilului pentru un lot de echipamente.
test("SR permite includerea mai multor echipamente", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
      items: [
        createItem({ equipmentId: "CIT00001" }),
        createItem({ equipmentId: "CIT00002" }),
        createItem({ equipmentId: "CIT00003" }),
      ],
    }),
  );

  assert.equal(result.items.length, 3);

  assert.equal(result.items[0].equipmentId, "CIT00001");
  assert.equal(result.items[1].equipmentId, "CIT00002");
  assert.equal(result.items[2].equipmentId, "CIT00003");
});

// Simulăm valori rămase în formular după schimbarea
// tipului de mișcare de către utilizator.
test("SR elimină proprietățile specifice predării și returului", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
      items: [
        createItem({
          assignmentMode: "fixed",
          returnStatus: "Defect",
          defectReason: "Defect test",
        }),
      ],
    }),
  );

  const item = result.items[0];

  assert.equal(Object.hasOwn(item, "assignmentMode"), false);
  assert.equal(Object.hasOwn(item, "returnStatus"), false);
  assert.equal(Object.hasOwn(item, "defectReason"), false);
});

// Verificăm păstrarea stării fizice și a observațiilor individuale.
test("SR păstrează starea fizică și observațiile echipamentului", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
      items: [
        createItem({
          condition: "  Bună  ",
          notes: "  Echipament funcțional  ",
        }),
      ],
    }),
  );

  assert.equal(result.items[0].condition, "Bună");
  assert.equal(result.items[0].notes, "Echipament funcțional");
});

// Verificăm protecția informațiilor generate pe server.
test("SR exclude proprietățile administrative ale documentului", () => {
  const result = buildMovementPayload(
    createForm({
      type: "responsibilityTransfer",
      id: "SR9999",
      operationId: "OP999",
      createdBy: "U9999",
      createdAt: "2026-01-01",
      updatedBy: "U9999",
    }),
  );

  assert.deepEqual(Object.keys(result).sort(), [
    "destination",
    "items",
    "notes",
    "source",
    "type",
  ]);
});

// Construirea cererii trebuie să păstreze formularul original.
test("SR nu modifică valorile originale ale formularului", () => {
  const form = createForm({
    type: "responsibilityTransfer",
  });

  const original = structuredClone(form);

  buildMovementPayload(form);

  assert.deepEqual(form, original);
});
