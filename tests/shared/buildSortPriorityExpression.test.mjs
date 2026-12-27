import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";
import { evaluateMongoExpression } from "../helpers/evaluateMongoExpression.mjs";

const { buildSortPriorityExpression } = loadModule(
  "src/shared/server/expressions/buildSortPriorityExpression.ts",
);

// Configurație sintetică independentă de modulele aplicației.
const order = Object.freeze({
  low: 10,
  medium: 20,
  high: 30,
});

// Evaluăm prioritatea unui document sintetic.
function evaluatePriority(item) {
  const expression = buildSortPriorityExpression("$priority", order);

  return evaluateMongoExpression(expression, item);
}

// ============================================================
// PRIORITĂȚI CONFIGURATE
// ============================================================

for (const [value, priority] of Object.entries(order)) {
  test(`Returnează prioritatea configurată pentru ${value}`, () => {
    assert.equal(evaluatePriority({ priority: value }), priority);
  });
}

// ============================================================
// VALORI NECUNOSCUTE
// ============================================================

test("Atribuie ultima prioritate unei valori necunoscute", () => {
  assert.equal(evaluatePriority({ priority: "unknown" }), 31);
});

test("Atribuie ultima prioritate unui câmp absent", () => {
  assert.equal(evaluatePriority({}), 31);
});

test("Atribuie ultima prioritate unei valori null", () => {
  assert.equal(evaluatePriority({ priority: null }), 31);
});

test("Atribuie ultima prioritate unui șir gol", () => {
  assert.equal(evaluatePriority({ priority: "" }), 31);
});

// ============================================================
// CONFIGURAȚII PERSONALIZATE
// ============================================================

test("Respectă prioritățile numerice indiferent de ordinea declarării", () => {
  const expression = buildSortPriorityExpression("$status", {
    third: 3,
    first: 1,
    second: 2,
  });

  assert.equal(evaluateMongoExpression(expression, { status: "first" }), 1);

  assert.equal(evaluateMongoExpression(expression, { status: "unknown" }), 4);
});

test("Acceptă prioritatea zero", () => {
  const expression = buildSortPriorityExpression("$status", {
    active: 0,
    inactive: 1,
  });

  assert.equal(evaluateMongoExpression(expression, { status: "active" }), 0);
});

test("Respinge o configurație goală", () => {
  assert.throws(
    () => buildSortPriorityExpression("$status", {}),
    /Ordinea de sortare nu poate fi goală/,
  );
});

// ============================================================
// EXPRESII MONGODB
// ============================================================

test("Acceptă o expresie MongoDB calculată", () => {
  const expression = buildSortPriorityExpression(
    {
      $ifNull: ["$priority", "medium"],
    },
    order,
  );

  assert.equal(evaluateMongoExpression(expression, {}), 20);

  assert.equal(evaluateMongoExpression(expression, { priority: "high" }), 30);
});

test("Interpretează literal valorile care încep cu $", () => {
  const expression = buildSortPriorityExpression("$status", {
    $special: 1,
    normal: 2,
  });

  assert.equal(
    evaluateMongoExpression(expression, {
      status: "$special",
    }),
    1,
  );
});

test("Păstrează expresia sursă într-o singură variabilă locală", () => {
  const source = {
    $ifNull: ["$priority", "low"],
  };

  const expression = buildSortPriorityExpression(source, order);

  assert.equal(expression.$let.vars.sortValue, source);

  for (const branch of expression.$let.in.$switch.branches) {
    assert.equal(branch.case.$eq[0], "$$sortValue");
  }
});
