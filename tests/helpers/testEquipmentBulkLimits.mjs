import test from "node:test";
import assert from "node:assert/strict";

// Generăm identificatori sintetici unici pentru testarea loturilor.
function createEquipmentIds(count) {
  return Array.from(
    { length: count },
    (_, index) => `CIT${String(index + 1).padStart(5, "0")}`,
  );
}

// Verificăm limitele operațiunilor în masă folosind
// validatorul și configurația reală a fiecărei operațiuni.
export function testEquipmentBulkLimits({
  operation,
  validate,
  createPayload,
  limit,
  ErrorType,
}) {
  // Verificăm acceptarea valorilor valide de graniță.
  for (const count of [1, limit - 1, limit]) {
    test(`${operation} acceptă ${count} echipamente`, () => {
      const equipmentIds = createEquipmentIds(count);

      const result = validate(createPayload({ equipmentIds }));

      assert.equal(result.equipmentIds.length, count);

      assert.deepEqual(Array.from(result.equipmentIds), equipmentIds);
    });
  }

  // Verificăm respingerea loturilor care depășesc limita.
  for (const count of [limit + 1, 15000]) {
    test(`${operation} respinge ${count} echipamente`, () => {
      const equipmentIds = createEquipmentIds(count);

      assert.throws(
        () => validate(createPayload({ equipmentIds })),
        (error) => {
          assert.ok(error instanceof ErrorType);

          assert.match(error.message, new RegExp(`maximum ${limit}`));

          return true;
        },
      );
    });
  }

  // Limita trebuie verificată înaintea identificatorilor.
  test(`${operation} verifică dimensiunea lotului înaintea identificatorilor`, () => {
    const equipmentIds = Array(limit + 1).fill("INVALID");

    assert.throws(
      () => validate(createPayload({ equipmentIds })),
      (error) => {
        assert.ok(error instanceof ErrorType);

        assert.match(error.message, new RegExp(`maximum ${limit}`));

        return true;
      },
    );
  });

  // Protejăm datele originale ale cererii.
  test(`${operation} nu modifică lotul respins`, () => {
    const equipmentIds = createEquipmentIds(limit + 1);
    const original = [...equipmentIds];

    assert.throws(() => validate(createPayload({ equipmentIds })), ErrorType);

    assert.deepEqual(equipmentIds, original);
  });
}
