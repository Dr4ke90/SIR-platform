import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția de extragere a proprietăților necesare.
const selectionItemModule = loadModule(
  "src/features/equipment/utils/buildEquipmentSelectionItem.ts",
);

const { buildEquipmentSelectionItem } = selectionItemModule;

// Încărcăm mecanismul de sincronizare cu dependența reală.
const { syncEquipmentSelection } = loadModule(
  "src/features/equipment/utils/syncEquipmentSelection.ts",
  {
    "@/features/equipment/utils/buildEquipmentSelectionItem":
      selectionItemModule,
  },
);

// Construim echipamente sintetice pentru testare.
function createEquipment(id, overrides = {}) {
  return {
    id,
    type: "Laptop",
    category: "Sisteme-it",
    model: "Model Test",
    series: "Serie Test",
    stockStatus: "Atribuit",
    custodianId: "E001",
    stockroomId: null,
    assignmentMode: "mobile",
    projectId: "P001",
    projectName: "Proiect Test",
    departmentName: "Departament Test",
    locationName: "Locație Test",
    ...overrides,
  };
}

// ============================================================
// EXTRAGEREA PROPRIETĂȚILOR
// ============================================================

test("Păstrează exclusiv proprietățile necesare selecției", () => {
  const equipment = createEquipment("ID001");

  const result = buildEquipmentSelectionItem(equipment);

  assert.deepEqual(
    { ...result },
    {
      id: "ID001",
      type: "Laptop",
      category: "Sisteme-it",
      stockStatus: "Atribuit",
      custodianId: "E001",
      stockroomId: null,
      assignmentMode: "mobile",
    },
  );
});

test("Exclude proprietățile inutile din selecție", () => {
  const equipment = createEquipment("ID001");

  const result = buildEquipmentSelectionItem(equipment);

  const excludedFields = [
    "model",
    "series",
    "projectId",
    "projectName",
    "departmentName",
    "locationName",
  ];

  for (const field of excludedFields) {
    assert.equal(Object.hasOwn(result, field), false);
  }
});

test("Păstrează valorile nedefinite ale echipamentelor istorice", () => {
  const equipment = createEquipment("ID001", {
    stockStatus: undefined,
    assignmentMode: undefined,
  });

  const result = buildEquipmentSelectionItem(equipment);

  assert.equal(result.stockStatus, undefined);
  assert.equal(result.assignmentMode, undefined);
});

// ============================================================
// SINCRONIZAREA SELECȚIEI
// ============================================================

test("Returnează o selecție goală în lipsa identificatorilor", () => {
  const result = syncEquipmentSelection(
    new Map(),
    [],
    [createEquipment("ID001")],
  );

  assert.equal(result.size, 0);
});

test("Memorează exclusiv echipamentele selectate", () => {
  const rows = [
    createEquipment("ID001"),
    createEquipment("ID002"),
    createEquipment("ID003"),
  ];

  const result = syncEquipmentSelection(new Map(), ["ID001", "ID003"], rows);

  assert.equal(result.size, 2);
  assert.equal(result.has("ID001"), true);
  assert.equal(result.has("ID002"), false);
  assert.equal(result.has("ID003"), true);
});

test("Nu introduce identificatori duplicați", () => {
  const result = syncEquipmentSelection(
    new Map(),
    ["ID001", "ID001", "ID001"],
    [createEquipment("ID001")],
  );

  assert.equal(result.size, 1);
});

// ============================================================
// SELECȚII ÎNTRE PAGINI
// ============================================================

test("Păstrează selecțiile de pe pagina anterioară", () => {
  const firstPage = [createEquipment("ID001"), createEquipment("ID002")];

  const secondPage = [createEquipment("ID051"), createEquipment("ID052")];

  let selection = syncEquipmentSelection(
    new Map(),
    ["ID001", "ID002"],
    firstPage,
  );

  selection = syncEquipmentSelection(
    selection,
    ["ID001", "ID002", "ID051"],
    secondPage,
  );

  assert.equal(selection.size, 3);

  assert.deepEqual([...selection.keys()], ["ID001", "ID002", "ID051"]);
});

test("Păstrează selecția când pagina curentă nu conține rezultate", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001"],
    [createEquipment("ID001")],
  );

  const result = syncEquipmentSelection(initial, ["ID001"], []);

  assert.equal(result.size, 1);
  assert.equal(result.has("ID001"), true);
});

test("Elimină echipamentele deselectate de pe alte pagini", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001", "ID002"],
    [createEquipment("ID001"), createEquipment("ID002")],
  );

  const result = syncEquipmentSelection(
    initial,
    ["ID002", "ID051"],
    [createEquipment("ID051")],
  );

  assert.equal(result.size, 2);
  assert.equal(result.has("ID001"), false);
  assert.equal(result.has("ID002"), true);
  assert.equal(result.has("ID051"), true);
});

// ============================================================
// ACTUALIZAREA DATELOR
// ============================================================

test("Actualizează statusul unui echipament deja selectat", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001"],
    [createEquipment("ID001")],
  );

  const result = syncEquipmentSelection(
    initial,
    ["ID001"],
    [
      createEquipment("ID001", {
        stockStatus: "Pierdut",
      }),
    ],
  );

  assert.equal(result.size, 1);
  assert.equal(result.get("ID001").stockStatus, "Pierdut");
});

test("Actualizează responsabilul și gestiunea echipamentului", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001"],
    [createEquipment("ID001")],
  );

  const result = syncEquipmentSelection(
    initial,
    ["ID001"],
    [
      createEquipment("ID001", {
        stockStatus: "Disponibil",
        custodianId: null,
        stockroomId: "G001",
        assignmentMode: null,
      }),
    ],
  );

  const equipment = result.get("ID001");

  assert.equal(equipment.custodianId, null);
  assert.equal(equipment.stockroomId, "G001");
  assert.equal(equipment.assignmentMode, null);
  assert.equal(equipment.stockStatus, "Disponibil");
});

// ============================================================
// RESETARE ȘI INTEGRITATE
// ============================================================

test("Resetarea selecției elimină toate datele memorate", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001"],
    [createEquipment("ID001")],
  );

  const result = syncEquipmentSelection(initial, [], []);

  assert.equal(result.size, 0);
});

test("Nu creează date pentru identificatorii necunoscuți", () => {
  const result = syncEquipmentSelection(
    new Map(),
    ["ID001", "ID999"],
    [createEquipment("ID001")],
  );

  assert.equal(result.size, 1);
  assert.equal(result.has("ID999"), false);
});

test("Nu modifică selecția anterioară", () => {
  const initial = syncEquipmentSelection(
    new Map(),
    ["ID001"],
    [createEquipment("ID001")],
  );

  const result = syncEquipmentSelection(
    initial,
    ["ID002"],
    [createEquipment("ID002")],
  );

  assert.notEqual(initial, result);
  assert.equal(initial.has("ID001"), true);
  assert.equal(initial.has("ID002"), false);
  assert.equal(result.has("ID001"), false);
});

// ============================================================
// VOLUME MARI DE DATE
// ============================================================

test("Sincronizează corect 15.000 de echipamente sintetice", () => {
  const rows = Array.from({ length: 15000 }, (_, index) =>
    createEquipment(`ID${index + 1}`),
  );

  const ids = rows.map((row) => row.id);

  const initial = syncEquipmentSelection(new Map(), ids, rows);

  assert.equal(initial.size, 15000);

  // Simulăm deselectarea primelor 50 de echipamente.
  const result = syncEquipmentSelection(
    initial,
    ids.slice(50),
    rows.slice(0, 50),
  );

  assert.equal(result.size, 14950);
  assert.equal(result.has("ID1"), false);
  assert.equal(result.has("ID51"), true);
  assert.equal(result.has("ID15000"), true);
});
