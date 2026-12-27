import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMongoExpression } from "../helpers/evaluateMongoExpression.mjs";
import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm expresia MongoDB utilizată pentru calcularea statusului.
const { buildEquipmentStatusExpression } = loadModule(
  "src/features/equipment/server/expressions/buildEquipmentStatusExpression.ts",
);

// Încărcăm regulile reale utilizate în interfața inventarului.
const { stockLabel, statuses } = loadModule(
  "src/features/equipment/types/equipmentAssignment.type.ts",
);

// ============================================================
// EVALUAREA IZOLATĂ A EXPRESIILOR
// ============================================================

// Calculăm statusul folosind evaluatorul MongoDB reutilizabil.
function getStatus(item) {
  return evaluateMongoExpression(buildEquipmentStatusExpression(), item);
}

// ============================================================
// STRUCTURA EXPRESIEI MONGODB
// ============================================================

test("Construiește expresia MongoDB pentru statusul operațional", () => {
  const expression = structuredClone(buildEquipmentStatusExpression());

  assert.deepEqual(expression, {
    $ifNull: [
      "$stockStatus",
      {
        $cond: [
          {
            $in: [
              {
                $ifNull: ["$custodianId", null],
              },
              [null, "", "E0000"],
            ],
          },
          "Neclasificat",
          "Atribuit",
        ],
      },
    ],
  });
});

// ============================================================
// STATUSURI EXPLICITE
// ============================================================

// Verificăm toate statusurile definite în aplicație.
for (const status of statuses) {
  test(`Păstrează statusul explicit ${status}`, () => {
    assert.equal(getStatus({ stockStatus: status }), status);
  });

  test(`Statusul ${status} are prioritate asupra responsabilului`, () => {
    assert.equal(
      getStatus({
        stockStatus: status,
        custodianId: "E001",
      }),
      status,
    );
  });
}

// ============================================================
// COMPATIBILITATEA CU ECHIPAMENTELE ISTORICE
// ============================================================

test("Echipamentul fără status și responsabil este neclasificat", () => {
  assert.equal(getStatus({}), "Neclasificat");
});

test("Responsabilul null determină statusul Neclasificat", () => {
  assert.equal(getStatus({ custodianId: null }), "Neclasificat");
});

test("Responsabilul gol determină statusul Neclasificat", () => {
  assert.equal(getStatus({ custodianId: "" }), "Neclasificat");
});

test("Responsabilul fictiv E0000 determină statusul Neclasificat", () => {
  assert.equal(getStatus({ custodianId: "E0000" }), "Neclasificat");
});

test("Responsabilul real determină statusul Atribuit", () => {
  assert.equal(getStatus({ custodianId: "E001" }), "Atribuit");
});

test("Statusul null permite determinarea alocării istorice", () => {
  assert.equal(
    getStatus({
      stockStatus: null,
      custodianId: "E001",
    }),
    "Atribuit",
  );
});

// ============================================================
// COMPATIBILITATEA CU INTERFAȚA
// ============================================================

const statusValues = [...statuses, null, undefined];

const custodianValues = ["E001", "E0000", "", null, undefined];

// Comparăm expresia MongoDB simulată cu funcția reală stockLabel().
for (const stockStatus of statusValues) {
  test(`Respectă stockLabel pentru statusul ${String(stockStatus)}`, () => {
    for (const custodianId of custodianValues) {
      const item = {
        stockStatus,
        custodianId,
      };

      assert.equal(
        getStatus(item),
        stockLabel(item),
        `Rezultat diferit pentru ${JSON.stringify(item)}`,
      );
    }
  });
}

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică documentul original", () => {
  const item = Object.freeze({
    stockStatus: null,
    custodianId: "E001",
  });

  const original = structuredClone(item);

  getStatus(item);

  assert.deepEqual(item, original);
});

test("Returnează expresii independente la apeluri succesive", () => {
  const first = buildEquipmentStatusExpression();
  const second = buildEquipmentStatusExpression();

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.$ifNull, second.$ifNull);
});
