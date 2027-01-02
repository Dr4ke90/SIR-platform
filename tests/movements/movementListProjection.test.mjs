import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm proiecția reală fără conexiune la MongoDB.
const { movementListProjection } = loadModule(
  "src/features/movements/server/projections/movementListProjection.ts",
);

// Copiem structura din contextul izolat pentru comparații stricte.
const projection = structuredClone(movementListProjection.$project);

// ============================================================
// STRUCTURA PROIECȚIEI
// ============================================================

test("Proiecția conține etapa $project", () => {
  assert.ok(movementListProjection.$project);
});

test("Exclude identificatorul intern MongoDB", () => {
  assert.equal(projection._id, 0);
});

test("Include proprietățile principale ale documentului", () => {
  const fields = [
    "id",
    "type",
    "date",
    "createdBy",
    "createdByName",
    "createdAt",
  ];

  for (const field of fields) {
    assert.equal(projection[field], 1);
  }
});

test("Conține exclusiv proprietățile necesare listei", () => {
  const expectedFields = [
    "_id",
    "id",
    "type",
    "date",
    "createdBy",
    "createdByName",
    "createdAt",
    "sourceName",
    "destinationName",
    "stockrooms",
    "itemCount",
  ];

  assert.deepEqual(Object.keys(projection).sort(), expectedFields.sort());
});

test("Exclude lista completă a echipamentelor", () => {
  assert.equal(Object.hasOwn(projection, "items"), false);
});

test("Exclude obiectele complete ale participanților", () => {
  assert.equal(Object.hasOwn(projection, "source"), false);
  assert.equal(Object.hasOwn(projection, "destination"), false);
});

test("Exclude proprietățile tehnice și observațiile generale", () => {
  const excludedFields = [
    "__v",
    "operationId",
    "updatedBy",
    "updatedAt",
    "notes",
  ];

  for (const field of excludedFields) {
    assert.equal(Object.hasOwn(projection, field), false);
  }
});

// ============================================================
// NUMĂRUL ECHIPAMENTELOR
// ============================================================

test("Calculează numărul echipamentelor folosind $size", () => {
  assert.deepEqual(projection.itemCount, {
    $size: {
      $ifNull: ["$items", []],
    },
  });
});

test("Folosește o listă goală când echipamentele lipsesc", () => {
  const fallback = projection.itemCount.$size.$ifNull[1];

  assert.deepEqual(fallback, []);
});

// ============================================================
// DENUMIREA SURSEI ȘI DESTINAȚIEI
// ============================================================

const parties = [
  ["source", "sourceName"],
  ["destination", "destinationName"],
];

for (const [party, field] of parties) {
  const expression = projection[field];

  const switchExpression = expression.$ifNull[0].$switch;

  const branches = switchExpression.branches;

  test(`${field} utilizează operatorul $switch`, () => {
    assert.ok(switchExpression);
    assert.ok(Array.isArray(branches));
  });

  test(`${field} conține cele patru reguli de afișare`, () => {
    assert.equal(branches.length, 4);
  });

  test(`${field} prioritizează transferurile între locații`, () => {
    assert.deepEqual(branches[0], {
      case: {
        $eq: ["$type", "locationTransfer"],
      },
      then: `$${party}.snapshot.locationName`,
    });
  });

  test(`${field} prioritizează transferurile între proiecte`, () => {
    assert.deepEqual(branches[1], {
      case: {
        $eq: ["$type", "projectTransfer"],
      },
      then: `$${party}.snapshot.projectName`,
    });
  });

  test(`${field} utilizează denumirea istorică a gestiunii`, () => {
    assert.deepEqual(branches[2], {
      case: {
        $eq: [`$${party}.kind`, "stockroom"],
      },
      then: `$${party}.snapshot.stockroomName`,
    });
  });

  test(`${field} utilizează numele istoric al angajatului`, () => {
    assert.deepEqual(branches[3], {
      case: {
        $eq: [`$${party}.kind`, "employee"],
      },
      then: `$${party}.snapshot.employeeName`,
    });
  });

  test(`${field} are o valoare implicită pentru tipuri necunoscute`, () => {
    assert.equal(switchExpression.default, "—");
  });

  test(`${field} are o valoare implicită pentru snapshot-uri incomplete`, () => {
    assert.equal(expression.$ifNull[1], "—");
  });
}

// ============================================================
// GESTIUNILE PROCESULUI-VERBAL
// ============================================================

test("Proiecția include gestiunile documentului", () => {
  assert.ok(projection.stockrooms);
});

test("Folosește o listă goală când echipamentele lipsesc", () => {
  assert.deepEqual(projection.stockrooms.$let.vars.items, {
    $ifNull: ["$items", []],
  });
});

test("Identifică gestiunile distincte din snapshot-uri", () => {
  const expression = projection.stockrooms.$let.in.$map;

  assert.equal(expression.as, "stockroomId");

  assert.deepEqual(expression.input.$setDifference[0], {
    $map: {
      input: "$$items",
      as: "item",
      in: {
        $ifNull: ["$$item.snapshot.stockroomId", null],
      },
    },
  });
});

test("Exclude identificatorii de gestiune nuli sau goi", () => {
  const expression = projection.stockrooms.$let.in.$map;

  assert.deepEqual(expression.input.$setDifference[1], [null, ""]);
});

test("Grupează echipamentele după identificatorul gestiunii", () => {
  const group = projection.stockrooms.$let.in.$map.in.$let;

  assert.deepEqual(group.vars.matchingItems, {
    $filter: {
      input: "$$items",
      as: "item",
      cond: {
        $eq: ["$$item.snapshot.stockroomId", "$$stockroomId"],
      },
    },
  });
});

test("Păstrează denumirea istorică a gestiunii", () => {
  const group = projection.stockrooms.$let.in.$map.in.$let;

  assert.deepEqual(group.in.stockroomName, {
    $ifNull: [
      {
        $arrayElemAt: ["$$matchingItems.snapshot.stockroomName", 0],
      },
      "—",
    ],
  });
});

test("Calculează numărul echipamentelor fiecărei gestiuni", () => {
  const group = projection.stockrooms.$let.in.$map.in.$let;

  assert.deepEqual(group.in.itemCount, {
    $size: "$$matchingItems",
  });
});

test("Rezumatul gestiunii conține exclusiv câmpurile necesare", () => {
  const group = projection.stockrooms.$let.in.$map.in.$let;

  assert.deepEqual(
    Object.keys(group.in).sort(),
    ["itemCount", "stockroomId", "stockroomName"].sort(),
  );
});
