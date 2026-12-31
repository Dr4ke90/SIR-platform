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
  createResponsibilityTransfer,
  createResponsibilityTransferItem,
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
  ["Schimbare responsabil", createResponsibilityTransfer],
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

test("Predarea necesită o persoană ca sursă", async () => {
  await assertInvalid(
    createHandover({
      source: createStockroomParty(),
    }),
    "destination",
  );
});

test("Returul necesită o persoană ca destinație", async () => {
  await assertInvalid(
    createReturn({
      destination: createStockroomParty(),
    }),
    "source",
  );
});

test("Predarea necesită proiectul primitorului", async () => {
  await assertInvalid(
    createHandover({
      destination: createEmployeeParty({
        projectId: null,
      }),
    }),
    "destination.projectId",
  );
});

test("Returul necesită proiectul de proveniență", async () => {
  await assertInvalid(
    createReturn({
      source: createEmployeeParty({
        projectId: null,
      }),
    }),
    "source.projectId",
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
    createStockroomTransfer({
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

  assert.equal(document.source.kind, "employee");
  assert.equal(document.source.employeeId, "E00010");
  assert.equal(document.source.projectId, null);

  assert.equal(document.source.snapshot.employeeName, "Gestionar Test");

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

// ==========================================================
// MODUL DE ALOCARE LA PREDARE
// ==========================================================

// Verificăm ambele moduri de alocare acceptate.
for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Predarea acceptă alocarea ${assignmentMode}`, async () => {
    const document = new Movement(
      createHandover({
        items: [createMovementItem({ assignmentMode })],
      }),
    );

    await document.validate();

    assert.equal(document.items[0].assignmentMode, assignmentMode);
  });
}

// Fiecare echipament predat trebuie să aibă o alocare.
test("Predarea fără mod de alocare este respinsă", async () => {
  await assertInvalid(
    createHandover({
      items: [createMovementItem()],
    }),
    "items.0.assignmentMode",
  );
});

// Respingem valorile neacceptate.
for (const assignmentMode of [
  null,
  "",
  "personal",
  "Mobile",
  "FIXED",
  "Mobilă",
  "Fixă",
]) {
  test(`Modelul respinge alocarea ${JSON.stringify(assignmentMode)}`, async () => {
    await assertInvalid(
      createHandover({
        items: [createMovementItem({ assignmentMode })],
      }),
      "items.0.assignmentMode",
    );
  });
}

// Permitem alocări diferite în același proces-verbal.
test("Predarea acceptă echipamente cu alocări mixte", async () => {
  const document = new Movement(
    createHandover({
      items: [
        createMovementItem({
          equipmentId: "CIT00001",
          assignmentMode: "mobile",
        }),
        createMovementItem({
          equipmentId: "CIT00002",
          assignmentMode: "fixed",
        }),
        createMovementItem({
          equipmentId: "CTB00001",
          assignmentMode: "mobile",
        }),
      ],
    }),
  );

  await document.validate();

  assert.equal(document.items.length, 3);

  assert.equal(document.items[0].assignmentMode, "mobile");
  assert.equal(document.items[1].assignmentMode, "fixed");
  assert.equal(document.items[2].assignmentMode, "mobile");
});

// Respingem întregul document dacă un singur articol este invalid.
test("Predarea respinge articolul fără alocare dintr-un lot", async () => {
  await assertInvalid(
    createHandover({
      items: [
        createMovementItem({
          equipmentId: "CIT00001",
          assignmentMode: "mobile",
        }),
        createMovementItem({
          equipmentId: "CIT00002",
        }),
      ],
    }),
    "items.1.assignmentMode",
  );
});

// ==========================================================
// MODUL DE ALOCARE LA RETUR
// ==========================================================

// Returul elimină alocarea activă.
test("Returul păstrează alocarea rezultată null", async () => {
  const document = new Movement(createReturn());

  await document.validate();

  assert.equal(document.items[0].assignmentMode, null);
});

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Returul respinge alocarea activă ${assignmentMode}`, async () => {
    await assertInvalid(
      createReturn({
        items: [
          createMovementItem({
            assignmentMode,
            returnStatus: "Disponibil",
          }),
        ],
      }),
      "items.0.assignmentMode",
    );
  });
}

// ==========================================================
// TRANSFERUL ÎNTRE GESTIUNI
// ==========================================================

test("Transferul între gestiuni nu are alocare activă", async () => {
  const document = new Movement(createStockroomTransfer());

  await document.validate();

  assert.equal(document.items[0].assignmentMode, null);
});

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Transferul între gestiuni respinge alocarea ${assignmentMode}`, async () => {
    await assertInvalid(
      createStockroomTransfer({
        items: [createMovementItem({ assignmentMode })],
      }),
      "items.0.assignmentMode",
    );
  });
}

// ==========================================================
// ISTORICUL MODULUI DE ALOCARE
// ==========================================================

// La predare, echipamentul poate proveni din gestiune,
// fără o alocare activă anterioară.
test("Predarea păstrează alocarea anterioară null", async () => {
  const document = new Movement(createHandover());

  await document.validate();

  assert.equal(document.items[0].snapshot.assignmentMode, null);

  assert.equal(document.items[0].assignmentMode, "mobile");
});

// La retur, păstrăm alocarea anterioară în snapshot.
for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Returul păstrează în snapshot alocarea anterioară ${assignmentMode}`, async () => {
    const item = createMovementItem({
      returnStatus: "Disponibil",
    });

    item.snapshot.assignmentMode = assignmentMode;

    const document = new Movement(
      createReturn({
        items: [item],
      }),
    );

    await document.validate();

    assert.equal(document.items[0].snapshot.assignmentMode, assignmentMode);

    assert.equal(document.items[0].assignmentMode, null);
  });
}

// Respingem valorile istorice neacceptate.
test("Snapshot-ul respinge un mod de alocare invalid", async () => {
  const item = createMovementItem({
    assignmentMode: "mobile",
  });

  item.snapshot.assignmentMode = "invalid";

  await assertInvalid(
    createHandover({
      items: [item],
    }),
    "items.0.snapshot.assignmentMode",
  );
});

// ==========================================================
// PROTECȚIA PROPRIETĂȚILOR SCHEMEI
// ==========================================================

// Verificăm existența proprietăților în schema compilată.
test("Schema Mongoose conține ambele proprietăți de alocare", () => {
  assert.ok(Movement.schema.path("items.assignmentMode"));

  assert.ok(Movement.schema.path("items.snapshot.assignmentMode"));
});

// Verificăm dacă proprietățile sunt păstrate la serializare.
test("Serializarea păstrează alocarea curentă și anterioară", async () => {
  const item = createMovementItem({
    returnStatus: "Disponibil",
  });

  item.snapshot.assignmentMode = "fixed";

  const document = new Movement(
    createReturn({
      items: [item],
    }),
  );

  await document.validate();

  const result = document.toObject();

  assert.equal(Object.hasOwn(result.items[0], "assignmentMode"), true);

  assert.equal(Object.hasOwn(result.items[0].snapshot, "assignmentMode"), true);

  assert.equal(result.items[0].assignmentMode, null);

  assert.equal(result.items[0].snapshot.assignmentMode, "fixed");
});

// Verificăm protecția împotriva proprietăților necunoscute.
test("Schema articolului utilizează strict throw", () => {
  const itemSchema = Movement.schema.path("items").schema;

  assert.equal(itemSchema.options.strict, "throw");
});

test("Schema snapshot-ului utilizează strict throw", () => {
  const itemSchema = Movement.schema.path("items").schema;
  const snapshotSchema = itemSchema.path("snapshot").schema;

  assert.equal(snapshotSchema.options.strict, "throw");
});

// ============================================================
// SCHIMBAREA RESPONSABILULUI
// ============================================================

// Verificăm prefixul documentului.
test("SR respinge prefixul unui transfer între angajați", async () => {
  await assertInvalid(
    createResponsibilityTransfer({
      id: "TA0001",
    }),
    "id",
  );
});

// Responsabilul trebuie să se schimbe efectiv.
test("SR respinge același responsabil", async () => {
  await assertInvalid(
    createResponsibilityTransfer({
      destination: createEmployeeParty(),
    }),
    "destination.employeeId",
  );
});

// Ambii participanți trebuie să reprezinte angajați.
test("SR respinge o gestiune drept sursă", async () => {
  await assertInvalid(
    createResponsibilityTransfer({
      source: createStockroomParty(),
    }),
    "destination.employeeId",
  );
});

test("SR respinge o gestiune drept destinație", async () => {
  await assertInvalid(
    createResponsibilityTransfer({
      destination: createStockroomParty(),
    }),
    "destination.employeeId",
  );
});

// ============================================================
// PROTECȚIA CONTEXTULUI ORGANIZAȚIONAL
// ============================================================

const responsibilityContextCases = [
  ["projectId", "PR999"],
  ["departmentId", "D999"],
  ["locationId", "L999"],
];

for (const [field, value] of responsibilityContextCases) {
  test(`SR respinge modificarea proprietății ${field}`, async () => {
    const data = createResponsibilityTransfer();

    data.destination[field] = value;

    await assertInvalid(data, `destination.${field}`);
  });
}

test("SR respinge lipsa proiectului sursă", async () => {
  const data = createResponsibilityTransfer();

  data.source.projectId = null;
  data.destination.projectId = null;

  await assertInvalid(data, "destination.projectId");
});

// Păstrăm compatibilitatea cu echipamentele istorice
// fără departament și locație specificate.
test("SR permite păstrarea contextului istoric incomplet", async () => {
  const data = createResponsibilityTransfer();

  data.source.departmentId = null;
  data.destination.departmentId = null;

  data.source.locationId = null;
  data.destination.locationId = null;

  const document = new Movement(data);

  await document.validate();

  assert.equal(document.source.locationId, null);
  assert.equal(document.destination.locationId, null);
});

// ============================================================
// PROTECȚIA MODULUI DE ALOCARE
// ============================================================

test("SR păstrează alocarea fixă înainte și după operațiune", async () => {
  const document = new Movement(createResponsibilityTransfer());

  await document.validate();

  assert.equal(document.items[0].snapshot.assignmentMode, "fixed");

  assert.equal(document.items[0].assignmentMode, "fixed");
});

// Verificăm alocarea anterioară operațiunii.
for (const mode of ["mobile", null, undefined]) {
  test(`SR respinge alocarea anterioară ${JSON.stringify(mode)}`, async () => {
    const item = createResponsibilityTransferItem();

    item.snapshot.assignmentMode = mode;

    await assertInvalid(
      createResponsibilityTransfer({
        items: [item],
      }),
      "items.0.snapshot.assignmentMode",
    );
  });
}

// Verificăm alocarea rezultată în urma operațiunii.
for (const mode of ["mobile", null, undefined]) {
  test(`SR respinge alocarea rezultată ${JSON.stringify(mode)}`, async () => {
    await assertInvalid(
      createResponsibilityTransfer({
        items: [
          createResponsibilityTransferItem({
            assignmentMode: mode,
          }),
        ],
      }),
      "items.0.assignmentMode",
    );
  });
}

// ============================================================
// SCHIMBAREA RESPONSABILULUI PENTRU MAI MULTE ECHIPAMENTE
// ============================================================

test("SR permite mai multe echipamente fixe", async () => {
  const document = new Movement(
    createResponsibilityTransfer({
      items: [
        createResponsibilityTransferItem({
          equipmentId: "CIT00001",
        }),
        createResponsibilityTransferItem({
          equipmentId: "CIT00002",
        }),
        createResponsibilityTransferItem({
          equipmentId: "CIT00003",
        }),
      ],
    }),
  );

  await document.validate();

  assert.equal(document.items.length, 3);

  for (const item of document.items) {
    assert.equal(item.assignmentMode, "fixed");
    assert.equal(item.snapshot.assignmentMode, "fixed");
  }
});

test("SR respinge documentul dacă un echipament este mobil", async () => {
  const mobileItem = createResponsibilityTransferItem({
    equipmentId: "CIT00002",
  });

  mobileItem.snapshot.assignmentMode = "mobile";

  await assertInvalid(
    createResponsibilityTransfer({
      items: [
        createResponsibilityTransferItem({
          equipmentId: "CIT00001",
        }),
        mobileItem,
      ],
    }),
    "items.1.snapshot.assignmentMode",
  );
});

// Proprietățile specifice returului sunt interzise.
test("SR respinge statusul de retur", async () => {
  await assertInvalid(
    createResponsibilityTransfer({
      items: [
        createResponsibilityTransferItem({
          returnStatus: "Disponibil",
        }),
      ],
    }),
    "items.0",
  );
});
