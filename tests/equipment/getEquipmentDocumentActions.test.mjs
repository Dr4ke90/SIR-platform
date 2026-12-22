import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import {
  createEquipment,
  createTablet,
  createPhone,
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

// Încărcăm configurația acțiunilor disponibile.
const documentActions = loadModule(
  "src/features/equipment/constants/equipmentDocumentActions.ts",
);

// Încărcăm funcția pe care o testăm.
const { getEquipmentDocumentActions } = loadModule(
  "src/features/equipment/utils/getEquipmentDocumentActions.ts",
  {
    "@/features/equipment/constants/equipmentDocumentActions": documentActions,

    "@/features/equipment/types/equipmentAssignment.type": equipmentAssignment,
  },
);

// Verificăm lista exactă a acțiunilor disponibile.
function expectActions(equipment, expected) {
  const result = getEquipmentDocumentActions(equipment);

  assert.deepEqual(Array.from(result), expected);
}

// ============================================================
// ECHIPAMENTE DISPONIBILE
// ============================================================

test("Un echipament disponibil permite predare și transfer între gestiuni", () => {
  expectActions(createEquipment(), ["handover", "stockroomTransfer"]);
});

test("O tabletă disponibilă permite predare și transfer între gestiuni", () => {
  expectActions(createTablet(), ["handover", "stockroomTransfer"]);
});

test("Un telefon disponibil permite predare și transfer între gestiuni", () => {
  expectActions(createPhone(), ["handover", "stockroomTransfer"]);
});

// ============================================================
// ECHIPAMENTE CU ALOCARE MOBILĂ
// ============================================================

test("Echipamentele mobile permit transferul între angajați", () => {
  expectActions(createMobileAssignedEquipment(), [
    "return",
    "employeeTransfer",
    "locationTransfer",
    "projectTransfer",
  ]);
});

test("Echipamentele mobile nu permit schimbarea responsabilului fix", () => {
  const actions = getEquipmentDocumentActions(createMobileAssignedEquipment());

  assert.ok(!actions.includes("responsibilityTransfer"));
});

test("Echipamentele mobile atribuite nu permit o nouă predare", () => {
  const actions = getEquipmentDocumentActions(createMobileAssignedEquipment());

  assert.ok(!actions.includes("handover"));
});

// ============================================================
// ECHIPAMENTE CU ALOCARE FIXĂ
// ============================================================

test("Echipamentele fixe permit schimbarea responsabilului", () => {
  expectActions(createFixedAssignedEquipment(), [
    "return",
    "locationTransfer",
    "responsibilityTransfer",
  ]);
});

test("Echipamentele fixe nu permit transferul direct între angajați", () => {
  const actions = getEquipmentDocumentActions(createFixedAssignedEquipment());

  assert.ok(!actions.includes("employeeTransfer"));
});

test("Echipamentele fixe nu permit transferul direct între proiecte", () => {
  const actions = getEquipmentDocumentActions(createFixedAssignedEquipment());

  assert.ok(!actions.includes("projectTransfer"));
});

test("Echipamentele fixe permit transferul între locații", () => {
  const actions = getEquipmentDocumentActions(createFixedAssignedEquipment());

  assert.ok(actions.includes("locationTransfer"));
});

// ============================================================
// ECHIPAMENTE DEFECTE
// ============================================================

test("Echipamentele defecte din gestiune permit trimiterea în service", () => {
  expectActions(createDefectiveEquipment(), [
    "sendToService",
    "stockroomTransfer",
  ]);
});

test("Echipamentele defecte nu permit predarea", () => {
  const actions = getEquipmentDocumentActions(createDefectiveEquipment());

  assert.ok(!actions.includes("handover"));
});

test("Echipamentele istorice defecte la angajat permit doar returul", () => {
  expectActions(createAssignedDefectiveEquipment(), ["return"]);
});

// ============================================================
// ECHIPAMENTE ÎN SERVICE
// ============================================================

test("Echipamentele în service permit doar returul din service", () => {
  expectActions(createServiceEquipment(), ["returnFromService"]);
});

// ============================================================
// ECHIPAMENTE PROPUSE PENTRU CASARE
// ============================================================

test("Echipamentele propuse pentru casare permit casarea și transferul", () => {
  expectActions(createPendingDisposalEquipment(), [
    "disposal",
    "stockroomTransfer",
  ]);
});

test("Echipamentele propuse pentru casare nu permit predarea", () => {
  const actions = getEquipmentDocumentActions(createPendingDisposalEquipment());

  assert.ok(!actions.includes("handover"));
});

test("Echipamentele propuse pentru casare nu permit trimiterea în service", () => {
  const actions = getEquipmentDocumentActions(createPendingDisposalEquipment());

  assert.ok(!actions.includes("sendToService"));
});

// ============================================================
// ECHIPAMENTE CASATE ȘI NECLASIFICATE
// ============================================================

test("Echipamentele casate nu permit operațiuni", () => {
  expectActions(createScrappedEquipment(), []);
});

test("Echipamentele neclasificate nu permit operațiuni prin documente", () => {
  expectActions(createUnclassifiedEquipment(), []);
});

// ============================================================
// COMPATIBILITATE CU ECHIPAMENTELE EXISTENTE
// ============================================================

test("Echipamentele atribuite fără mod de alocare permit doar returul", () => {
  expectActions(createAssignedEquipment(), ["return"]);
});

test("Echipamentele cu alocare null permit doar returul", () => {
  expectActions(
    createAssignedEquipment({
      assignmentMode: null,
    }),
    ["return"],
  );
});

test("Echipamentele istorice atribuite permit doar returul", () => {
  expectActions(createLegacyAssignedEquipment(), ["return"]);
});

test("Înregistrarea istorică Rezervă nu este considerată angajat", () => {
  expectActions(
    createUnclassifiedEquipment({
      custodianId: "E0000",
    }),
    [],
  );
});

// ============================================================
// INTEGRITATEA CUSTODIEI
// ============================================================

test("Respinge echipamentele aflate simultan la angajat și în gestiune", () => {
  expectActions(
    createEquipment({
      custodianId: "E0001",
    }),
    [],
  );
});

test("Respinge echipamentele disponibile fără gestiune", () => {
  expectActions(
    createEquipment({
      stockroomId: null,
    }),
    [],
  );
});

test("Respinge echipamentele atribuite fără responsabil", () => {
  expectActions(
    createAssignedEquipment({
      custodianId: null,
    }),
    [],
  );
});

test("Respinge echipamentele atribuite care figurează în stoc", () => {
  expectActions(
    createEquipment({
      stockStatus: "Atribuit",
    }),
    [],
  );
});

test("Respinge echipamentele casate chiar dacă au responsabil", () => {
  expectActions(
    createAssignedEquipment({
      stockStatus: "Casat",
    }),
    [],
  );
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Funcția nu modifică echipamentul primit", () => {
  const equipment = createMobileAssignedEquipment();
  const original = structuredClone(equipment);

  getEquipmentDocumentActions(equipment);

  assert.deepEqual(equipment, original);
});

test("Modificarea rezultatului nu afectează configurația originală", () => {
  const equipment = createEquipment();

  const firstResult = getEquipmentDocumentActions(equipment);

  firstResult.push("disposal");

  const secondResult = getEquipmentDocumentActions(equipment);

  assert.deepEqual(Array.from(secondResult), ["handover", "stockroomTransfer"]);
});
