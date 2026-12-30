import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { evaluateMongoExpression } from "../helpers/evaluateMongoExpression.mjs";

// Încărcăm tipurile și regulile reale pentru statusuri.
const assignmentModule = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

const { statuses } = assignmentModule;

// Încărcăm regulile de afișare utilizate în interfață.
const { shouldShowAssignmentMode } = loadModule(
  "src/features/equipment/utils/assignmentModeRules.ts",
  {
    "@/features/equipment/types/equipmentAssignment.type": assignmentModule,
  },
);

// Încărcăm expresia pentru determinarea statusului.
const statusExpressionModule = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentStatusExpression.ts",
);

// Încărcăm expresia pentru determinarea modului de alocare.
const { buildEquipmentAssignmentExpression } = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentAssignmentExpression.ts",
  {
    "@/features/equipment/server/expressions/buildEquipmentStatusExpression":
      statusExpressionModule,
  },
);

// Evaluăm expresia MongoDB pentru un echipament sintetic.
function getAssignment(item) {
  return evaluateMongoExpression(buildEquipmentAssignmentExpression(), item);
}

// ============================================================
// MODURI DE ALOCARE EXPLICITE
// ============================================================

for (const mode of ["mobile", "fixed"]) {
  test(`Păstrează modul de alocare ${mode}`, () => {
    assert.equal(
      getAssignment({
        assignmentMode: mode,
        stockStatus: "Atribuit",
        custodianId: "E001",
      }),
      mode,
    );
  });

  test(`Păstrează alocarea ${mode} pentru echipamentele pierdute`, () => {
    assert.equal(
      getAssignment({
        assignmentMode: mode,
        stockStatus: "Pierdut",
        custodianId: "E001",
      }),
      mode,
    );
  });

  test(`Modul explicit ${mode} are prioritate asupra valorii calculate`, () => {
    assert.equal(
      getAssignment({
        assignmentMode: mode,
      }),
      mode,
    );
  });
}

// ============================================================
// ALOCARE NESPECIFICATĂ
// ============================================================

test("Echipamentul atribuit fără mod explicit este nespecificat", () => {
  assert.equal(
    getAssignment({
      stockStatus: "Atribuit",
      custodianId: "E001",
    }),
    "unspecified",
  );
});

test("Echipamentul pierdut cu responsabil păstrează alocarea nespecificată", () => {
  assert.equal(
    getAssignment({
      stockStatus: "Pierdut",
      custodianId: "E001",
    }),
    "unspecified",
  );
});

test("Echipamentul istoric cu responsabil este nespecificat", () => {
  assert.equal(
    getAssignment({
      custodianId: "E001",
    }),
    "unspecified",
  );
});

test("Acceptă un mod de alocare null pentru echipamentul atribuit", () => {
  assert.equal(
    getAssignment({
      assignmentMode: null,
      stockStatus: "Atribuit",
      custodianId: "E001",
    }),
    "unspecified",
  );
});

// ============================================================
// ECHIPAMENTE FĂRĂ ALOCARE
// ============================================================

test("Echipamentul fără informații de custodie nu are alocare", () => {
  assert.equal(getAssignment({}), "none");
});

for (const custodianId of [undefined, null, "", "E0000"]) {
  test(`Exclude responsabilul ${JSON.stringify(custodianId)}`, () => {
    assert.equal(
      getAssignment({
        stockStatus: "Atribuit",
        custodianId,
      }),
      "none",
    );
  });
}

test("Echipamentul atribuit cu gestiune permanentă necesită alocare", () => {
  assert.equal(
    getAssignment({
      stockStatus: "Atribuit",
      custodianId: "E001",
      stockroomId: "G001",
    }),
    "unspecified",
  );
});

test("Echipamentul pierdut din gestiune nu necesită alocare", () => {
  assert.equal(
    getAssignment({
      stockStatus: "Pierdut",
      stockroomId: "G001",
    }),
    "none",
  );
});

// ============================================================
// STATUSURI INCOMPATIBILE CU ALOCAREA
// ============================================================

for (const status of [
  "Disponibil",
  "Defect",
  "În service",
  "De casat",
  "Casat",
]) {
  test(`Statusul ${status} nu necesită un mod de alocare`, () => {
    assert.equal(
      getAssignment({
        stockStatus: status,
        custodianId: "E001",
      }),
      "none",
    );
  });
}

// ============================================================
// COMPATIBILITATEA CU INTERFAȚA
// ============================================================

const statusValues = [...statuses, null, undefined];

const custodianValues = ["E001", "E0000", "", null, undefined];

const stockroomValues = ["G001", "", null, undefined];

const assignmentValues = ["mobile", "fixed", null, undefined];

// Comparăm expresia MongoDB simulată cu regulile de afișare
// pentru toate combinațiile relevante de proprietăți.
for (const stockStatus of statusValues) {
  test(`Respectă regulile interfeței pentru statusul ${String(stockStatus)}`, () => {
    for (const custodianId of custodianValues) {
      for (const stockroomId of stockroomValues) {
        for (const assignmentMode of assignmentValues) {
          const item = {
            stockStatus,
            custodianId,
            stockroomId,
            assignmentMode,
          };

          const expected =
            assignmentMode ??
            (shouldShowAssignmentMode(item) ? "unspecified" : "none");

          assert.equal(
            getAssignment(item),
            expected,
            `Rezultat diferit pentru ${JSON.stringify(item)}`,
          );
        }
      }
    }
  });
}

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică documentul original", () => {
  const item = Object.freeze({
    stockStatus: "Atribuit",
    custodianId: "E001",
    assignmentMode: null,
  });

  const original = structuredClone(item);

  getAssignment(item);

  assert.deepEqual(item, original);
});

test("Returnează expresii independente la apeluri succesive", () => {
  const first = buildEquipmentAssignmentExpression();
  const second = buildEquipmentAssignmentExpression();

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.$cond, second.$cond);
});
