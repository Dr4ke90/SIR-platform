import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm implementarea reală a regulii de proprietate.
const { resolveOwnerDepartment, EquipmentOwnershipError } = loadModule(
  "src/features/equipment/utils/resolveOwnerDepartment.ts",
);

// Gestiuni sintetice utilizate exclusiv pentru teste.
const itRoom = {
  id: "G001",
  departmentId: "D001",
};

const hvacRoom = {
  id: "G002",
  departmentId: "D002",
};

// ============================================================
// STABILIREA DEPARTAMENTULUI PROPRIETAR
// ============================================================

test("Recepția stabilește proprietarul din departamentul gestiunii", () => {
  assert.equal(resolveOwnerDepartment(itRoom), "D001");
});

test("Stabilește proprietarul unui echipament cu valoarea null", () => {
  assert.equal(resolveOwnerDepartment(itRoom, null), "D001");
});

test("Stabilește proprietarul unui echipament istoric fără departament", () => {
  assert.equal(resolveOwnerDepartment(hvacRoom, undefined), "D002");
});

test("Păstrează proprietarul existent pentru același departament", () => {
  assert.equal(resolveOwnerDepartment(itRoom, "D001"), "D001");
});

test("Permite preluarea într-o altă gestiune a aceluiași departament", () => {
  const anotherRoom = {
    id: "G003",
    departmentId: "D001",
  };

  assert.equal(resolveOwnerDepartment(anotherRoom, "D001"), "D001");
});

// ============================================================
// PROTECȚIA ÎMPOTRIVA TRANSFERURILOR PATRIMONIALE
// ============================================================

test("Respinge preluarea unui echipament IT într-o gestiune HVAC", () => {
  assert.throws(
    () => resolveOwnerDepartment(hvacRoom, "D001"),
    /transfer patrimonial/,
  );
});

test("Respinge preluarea unui echipament HVAC într-o gestiune IT", () => {
  assert.throws(
    () => resolveOwnerDepartment(itRoom, "D002"),
    /transfer patrimonial/,
  );
});

// ============================================================
// VALIDAREA DEPARTAMENTULUI GESTIUNII
// ============================================================

for (const value of [undefined, null, "", "   ", 123, false, {}, []]) {
  test(`Respinge departamentul invalid al gestiunii: ${JSON.stringify(value)}`, () => {
    assert.throws(
      () => resolveOwnerDepartment({ departmentId: value }),
      /Gestiunea selectată nu are un departament asociat/,
    );
  });
}

// ============================================================
// VALIDAREA PROPRIETARULUI EXISTENT
// ============================================================

for (const value of ["", "   ", 123, false, {}, []]) {
  test(`Respinge proprietarul existent invalid: ${JSON.stringify(value)}`, () => {
    assert.throws(
      () => resolveOwnerDepartment(itRoom, value),
      /Departamentul proprietar al echipamentului este invalid/,
    );
  });
}

// ============================================================
// NORMALIZAREA IDENTIFICATORILOR
// ============================================================

test("Normalizează identificatorul departamentului gestiunii", () => {
  const room = {
    departmentId: "  D001  ",
  };

  assert.equal(resolveOwnerDepartment(room), "D001");
});

test("Normalizează identificatorul proprietarului existent", () => {
  assert.equal(resolveOwnerDepartment(itRoom, "  D001  "), "D001");
});

test("Nu modifică obiectul gestiunii primit ca argument", () => {
  const room = Object.freeze({
    id: "G001",
    departmentId: " D001 ",
  });

  const result = resolveOwnerDepartment(room);

  assert.equal(result, "D001");
  assert.equal(room.departmentId, " D001 ");
});

// ============================================================
// ERORI DE PROPRIETATE PATRIMONIALĂ
// ============================================================

test("Returnează o eroare de business pentru gestiunea fără departament", () => {
  assert.throws(
    () => resolveOwnerDepartment({ departmentId: null }),
    (error) => {
      assert.ok(error instanceof EquipmentOwnershipError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.name, "EquipmentOwnershipError");

      return true;
    },
  );
});

test("Returnează o eroare de business pentru proprietarul invalid", () => {
  assert.throws(
    () => resolveOwnerDepartment(itRoom, ""),
    (error) => {
      assert.ok(error instanceof EquipmentOwnershipError);
      assert.equal(error.statusCode, 400);

      return true;
    },
  );
});

test("Identifică echipamentul care necesită transfer patrimonial", () => {
  assert.throws(
    () => resolveOwnerDepartment(itRoom, "D999", "CIT0001"),
    (error) => {
      assert.ok(error instanceof EquipmentOwnershipError);

      assert.equal(error.statusCode, 400);

      assert.equal(
        error.message,
        "Echipamentul CIT0001 aparține altui departament. Este necesar un transfer patrimonial.",
      );

      return true;
    },
  );
});

test("Returnează un mesaj valid în lipsa identificatorului echipamentului", () => {
  assert.throws(
    () => resolveOwnerDepartment(itRoom, "D999"),
    (error) => {
      assert.ok(error instanceof EquipmentOwnershipError);

      assert.equal(
        error.message,
        "Echipamentul aparține altui departament. Este necesar un transfer patrimonial.",
      );

      return true;
    },
  );
});
