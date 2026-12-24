import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createEquipment,
  createAssignedEquipment,
  createMobileAssignedEquipment,
  createFixedAssignedEquipment,
  createDefectiveEquipment,
  createAssignedDefectiveEquipment,
  createServiceEquipment,
  createScrappedEquipment,
  createPendingDisposalEquipment,
  createUnclassifiedEquipment,
  createLegacyAssignedEquipment,
} from "../fixtures/movementEquipmentFixtures.mjs";

// Încărcăm implementarea reală a statusurilor.
const equipmentAssignment = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

// Încărcăm regulile de eligibilitate pentru alocare.
const {
  canSetAssignmentMode,
  canSetBulkAssignmentMode,
  shouldShowAssignmentMode,
} = loadModule("src/features/equipment/utils/assignmentModeRules.ts", {
  "@/features/equipment/types/equipmentAssignment.type": equipmentAssignment,
});

// ============================================================
// ECHIPAMENTE ELIGIBILE
// ============================================================

test("Permite stabilirea alocării unui echipament atribuit", () => {
  const equipment = createAssignedEquipment();

  assert.equal(canSetAssignmentMode(equipment), true);
});

test("Permite stabilirea alocării când valoarea este null", () => {
  const equipment = createAssignedEquipment({
    assignmentMode: null,
  });

  assert.equal(canSetAssignmentMode(equipment), true);
});

test("Permite stabilirea alocării când proprietatea lipsește", () => {
  const equipment = createAssignedEquipment();

  delete equipment.assignmentMode;

  assert.equal(canSetAssignmentMode(equipment), true);
});

test("Permite clasificarea echipamentelor istorice atribuite", () => {
  const equipment = createLegacyAssignedEquipment();

  assert.equal(canSetAssignmentMode(equipment), true);
});

// ============================================================
// PROTECȚIA ALOCĂRILOR EXISTENTE
// ============================================================

test("Respinge echipamentele cu alocare mobilă", () => {
  assert.equal(canSetAssignmentMode(createMobileAssignedEquipment()), false);
});

test("Respinge echipamentele cu alocare fixă", () => {
  assert.equal(canSetAssignmentMode(createFixedAssignedEquipment()), false);
});

test("Respinge valorile necunoscute ale modului de alocare", () => {
  const equipment = createAssignedEquipment({
    assignmentMode: "unknown",
  });

  assert.equal(canSetAssignmentMode(equipment), false);
});

test("Respinge un mod de alocare stocat ca text gol", () => {
  const equipment = createAssignedEquipment({
    assignmentMode: "",
  });

  assert.equal(canSetAssignmentMode(equipment), false);
});

// ============================================================
// STATUSURI NEELIGIBILE
// ============================================================

const invalidEquipmentCases = [
  ["Disponibil", createEquipment],
  ["Defect", createDefectiveEquipment],
  ["Defect la angajat", createAssignedDefectiveEquipment],
  ["În service", createServiceEquipment],
  ["De casat", createPendingDisposalEquipment],
  ["Casat", createScrappedEquipment],
  ["Neclasificat", createUnclassifiedEquipment],
];

for (const [label, factory] of invalidEquipmentCases) {
  test(`Respinge echipamentele în situația ${label}`, () => {
    const equipment = factory();

    assert.equal(canSetAssignmentMode(equipment), false);
  });
}

// ============================================================
// INTEGRITATEA CUSTODIEI
// ============================================================

test("Respinge echipamentele fără responsabil", () => {
  const equipment = createAssignedEquipment({
    custodianId: null,
  });

  assert.equal(canSetAssignmentMode(equipment), false);
});

test("Respinge responsabilul istoric Rezervă", () => {
  const equipment = createAssignedEquipment({
    custodianId: "E0000",
  });

  assert.equal(canSetAssignmentMode(equipment), false);
});

test("Respinge echipamentele aflate simultan la angajat și în gestiune", () => {
  const equipment = createAssignedEquipment({
    stockroomId: "STK001",
  });

  assert.equal(canSetAssignmentMode(equipment), false);
});

test("Permite existența unei gestiuni de proveniență", () => {
  const equipment = createAssignedEquipment({
    stockroomId: null,
    originRoomId: "STK001",
  });

  assert.equal(canSetAssignmentMode(equipment), true);
});

// ============================================================
// SELECȚII MULTIPLE
// ============================================================

test("Respinge o selecție goală", () => {
  assert.equal(canSetBulkAssignmentMode([]), false);
});

test("Acceptă selecția unui singur echipament eligibil", () => {
  const equipment = [createAssignedEquipment()];

  assert.equal(canSetBulkAssignmentMode(equipment), true);
});

test("Acceptă mai multe echipamente eligibile", () => {
  const equipment = [
    createAssignedEquipment({ id: "CIT0001" }),
    createAssignedEquipment({ id: "CIT0002" }),
    createAssignedEquipment({ id: "CIT0003" }),
  ];

  assert.equal(canSetBulkAssignmentMode(equipment), true);
});

test("Acceptă echipamente atribuite unor angajați diferiți", () => {
  const equipment = [
    createAssignedEquipment({
      id: "CIT0001",
      custodianId: "E0001",
    }),

    createAssignedEquipment({
      id: "CIT0002",
      custodianId: "E0002",
    }),
  ];

  assert.equal(canSetBulkAssignmentMode(equipment), true);
});

test("Acceptă echipamente din categorii diferite", () => {
  const equipment = [
    createAssignedEquipment({
      id: "CIT0001",
      type: "Laptop",
      category: "Sisteme-it",
    }),

    createAssignedEquipment({
      id: "CTB0001",
      type: "Tableta",
      category: "Tablete",
    }),

    createAssignedEquipment({
      id: "CTM0001",
      type: "Telefon",
      category: "Telefoane",
    }),
  ];

  assert.equal(canSetBulkAssignmentMode(equipment), true);
});

test("Respinge identificatorii duplicați", () => {
  const equipment = [
    createAssignedEquipment({ id: "CIT0001" }),
    createAssignedEquipment({ id: "CIT0001" }),
  ];

  assert.equal(canSetBulkAssignmentMode(equipment), false);
});

test("Respinge selecția care conține o alocare mobilă existentă", () => {
  const equipment = [
    createAssignedEquipment(),
    createMobileAssignedEquipment(),
  ];

  assert.equal(canSetBulkAssignmentMode(equipment), false);
});

test("Respinge selecția care conține o alocare fixă existentă", () => {
  const equipment = [createAssignedEquipment(), createFixedAssignedEquipment()];

  assert.equal(canSetBulkAssignmentMode(equipment), false);
});

test("Respinge selecția mixtă de echipamente atribuite și disponibile", () => {
  const equipment = [createAssignedEquipment(), createEquipment()];

  assert.equal(canSetBulkAssignmentMode(equipment), false);
});

test("Acceptă o selecție extinsă de echipamente eligibile", () => {
  const equipment = Array.from({ length: 500 }, (_, index) =>
    createAssignedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  assert.equal(canSetBulkAssignmentMode(equipment), true);
});

test("Respinge întreaga selecție dacă un singur echipament nu este eligibil", () => {
  const equipment = Array.from({ length: 500 }, (_, index) =>
    createAssignedEquipment({
      id: `CIT${String(index + 1).padStart(4, "0")}`,
    }),
  );

  // Simulăm un singur echipament deja clasificat.
  equipment[250].assignmentMode = "fixed";

  assert.equal(canSetBulkAssignmentMode(equipment), false);
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Validarea individuală nu modifică echipamentul", () => {
  const equipment = createAssignedEquipment();
  const original = structuredClone(equipment);

  canSetAssignmentMode(equipment);

  assert.deepEqual(equipment, original);
});

test("Validarea în masă nu modifică selecția originală", () => {
  const equipment = [
    createAssignedEquipment(),
    createLegacyAssignedEquipment(),
  ];

  const original = structuredClone(equipment);

  canSetBulkAssignmentMode(equipment);

  assert.deepEqual(equipment, original);
});

// ============================================================
// AFIȘAREA MODULUI DE ALOCARE
// ============================================================

test("Afișează alocarea unui echipament mobil atribuit", () => {
  const equipment = createMobileAssignedEquipment();

  assert.equal(shouldShowAssignmentMode(equipment), true);
});

test("Afișează alocarea unui echipament fix atribuit", () => {
  const equipment = createFixedAssignedEquipment();

  assert.equal(shouldShowAssignmentMode(equipment), true);
});

test("Păstrează vizibilă alocarea mobilă după pierdere", () => {
  const equipment = {
    ...createMobileAssignedEquipment(),
    stockStatus: "Pierdut",
  };

  assert.equal(shouldShowAssignmentMode(equipment), true);
});

test("Păstrează vizibilă alocarea fixă după pierdere", () => {
  const equipment = {
    ...createFixedAssignedEquipment(),
    stockStatus: "Pierdut",
  };

  assert.equal(shouldShowAssignmentMode(equipment), true);
});

test("Ascunde alocarea unui echipament pierdut din gestiune", () => {
  const equipment = {
    ...createEquipment(),
    stockStatus: "Pierdut",
    stockroomId: "G1",
    custodianId: null,
  };

  assert.equal(shouldShowAssignmentMode(equipment), false);
});

test("Ascunde alocarea pentru responsabilul istoric Rezervă", () => {
  const equipment = {
    ...createAssignedEquipment(),
    custodianId: "E0000",
    stockStatus: "Pierdut",
  };

  assert.equal(shouldShowAssignmentMode(equipment), false);
});

test("Ascunde alocarea pentru o custodie inconsistentă", () => {
  const equipment = {
    ...createAssignedEquipment(),
    stockroomId: "G1",
    stockStatus: "Pierdut",
  };

  assert.equal(shouldShowAssignmentMode(equipment), false);
});

test("Permite afișarea alocării unui echipament istoric atribuit", () => {
  const equipment = createLegacyAssignedEquipment();

  assert.equal(shouldShowAssignmentMode(equipment), true);
});

test("Alocarea unui echipament pierdut rămâne vizibilă fără posibilitatea stabilirii acesteia", () => {
  const equipment = {
    ...createAssignedEquipment(),
    stockStatus: "Pierdut",
  };

  assert.equal(shouldShowAssignmentMode(equipment), true);
  assert.equal(canSetAssignmentMode(equipment), false);
  assert.equal(canSetBulkAssignmentMode([equipment]), false);
});