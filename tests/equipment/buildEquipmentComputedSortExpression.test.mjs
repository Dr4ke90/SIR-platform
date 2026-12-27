import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { evaluateMongoExpression } from "../helpers/evaluateMongoExpression.mjs";

// Încărcăm configurația reală de sortare.
const sortConstants = loadModule(
  "src/features/equipment/constants/equipmentSort.constants.ts",
);

// Încărcăm expresia generică pentru priorități.
const priorityModule = loadModule(
  "src/shared/server/expressions/buildSortPriorityExpression.ts",
);

// Încărcăm expresia pentru status.
const statusModule = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentStatusExpression.ts",
);

// Încărcăm expresia pentru modul de alocare.
const assignmentModule = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentAssignmentExpression.ts",
  {
    "@/features/equipment/server/expressions/buildEquipmentStatusExpression":
      statusModule,
  },
);

// Încărcăm expresia principală cu dependențele reale.
const { buildEquipmentComputedSortExpression } = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentComputedSortExpression.ts",
  {
    "@/features/equipment/constants/equipmentSort.constants": sortConstants,

    "@/shared/server/expressions/buildSortPriorityExpression": priorityModule,

    "@/features/equipment/server/expressions/buildEquipmentStatusExpression":
      statusModule,

    "@/features/equipment/server/expressions/buildEquipmentAssignmentExpression":
      assignmentModule,
  },
);

// Evaluăm prioritatea calculată pentru un document sintetic.
function evaluatePriority(field, item) {
  const expression = buildEquipmentComputedSortExpression(field);

  return evaluateMongoExpression(expression, item);
}

// ============================================================
// SORTAREA DUPĂ STATUS
// ============================================================

const statusCases = [
  ["Disponibil", 1],
  ["Atribuit", 2],
  ["Defect", 3],
  ["În service", 4],
  ["De casat", 5],
  ["Pierdut", 6],
  ["Casat", 7],
  ["Neclasificat", 8],
];

for (const [stockStatus, priority] of statusCases) {
  test(`Calculează prioritatea pentru statusul ${stockStatus}`, () => {
    assert.equal(evaluatePriority("stockStatus", { stockStatus }), priority);
  });
}

// ============================================================
// COMPATIBILITATE CU DOCUMENTELE ISTORICE
// ============================================================

test("Consideră atribuit echipamentul cu responsabil real", () => {
  assert.equal(
    evaluatePriority("stockStatus", {
      custodianId: "E001",
    }),
    2,
  );
});

test("Consideră neclasificat echipamentul fără responsabil", () => {
  assert.equal(evaluatePriority("stockStatus", {}), 8);
});

test("Consideră neclasificat echipamentul cu responsabil rezervă", () => {
  assert.equal(
    evaluatePriority("stockStatus", {
      custodianId: "E0000",
    }),
    8,
  );
});

test("Statusul explicit are prioritate față de cel dedus", () => {
  assert.equal(
    evaluatePriority("stockStatus", {
      stockStatus: "Pierdut",
      custodianId: "E001",
    }),
    6,
  );
});

test("Atribuie ultima prioritate unui status necunoscut", () => {
  assert.equal(
    evaluatePriority("stockStatus", {
      stockStatus: "Necunoscut",
    }),
    9,
  );
});

// ============================================================
// SORTAREA DUPĂ MODUL DE ALOCARE
// ============================================================

test("Alocarea mobilă are prioritatea 1", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      assignmentMode: "mobile",
    }),
    1,
  );
});

test("Alocarea fixă are prioritatea 2", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      assignmentMode: "fixed",
    }),
    2,
  );
});

test("Alocarea nespecificată are prioritatea 3", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      stockStatus: "Atribuit",
      custodianId: "E001",
    }),
    3,
  );
});

test("Echipamentul fără alocare are prioritatea 4", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      stockStatus: "Disponibil",
      stockroomId: "G001",
    }),
    4,
  );
});

test("Echipamentul istoric atribuit are alocare nespecificată", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      custodianId: "E001",
    }),
    3,
  );
});

test("Echipamentul pierdut cu responsabil păstrează alocarea nespecificată", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      stockStatus: "Pierdut",
      custodianId: "E001",
    }),
    3,
  );
});

test("Echipamentul pierdut în gestiune nu necesită alocare", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      stockStatus: "Pierdut",
      stockroomId: "G001",
    }),
    4,
  );
});

test("Echipamentul rezervă nu necesită alocare", () => {
  assert.equal(
    evaluatePriority("assignmentMode", {
      custodianId: "E0000",
    }),
    4,
  );
});

// ============================================================
// PROTECȚIE PENTRU CÂMPURI NESUPORTATE
// ============================================================

for (const field of ["id", "model", "projectName", "unknown"]) {
  test(`Respinge câmpul nesuportat ${field}`, () => {
    assert.throws(
      () => buildEquipmentComputedSortExpression(field),
      /Câmp de sortare calculată nesuportat/,
    );
  });
}
