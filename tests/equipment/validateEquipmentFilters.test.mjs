import test from "node:test";
import assert from "node:assert/strict";

import { loadEquipmentQueryValidators } from "../helpers/loadEquipmentQueryValidators.mjs";

// Încărcăm validatorul și configurația reală a inventarului.
const {
  validateEquipmentFilters,
  EquipmentQueryError,
  EQUIPMENT_FILTER_FIELDS,
  EQUIPMENT_QUERY_LIMITS,
  statuses,
} = loadEquipmentQueryValidators();

// Construim parametrii unei cereri simulate.
function validate(filters = {}) {
  return validateEquipmentFilters(new URLSearchParams(filters));
}

// Verificăm tipul erorii, codul HTTP și proprietatea invalidă.
function expectFilterError(params, field) {
  assert.throws(
    () => validateEquipmentFilters(params),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.field, field);

      return true;
    },
  );
}

// ============================================================
// FILTRE INDIVIDUALE
// ============================================================

test("Returnează un obiect gol în lipsa filtrelor", () => {
  const result = validate();

  assert.equal(Object.keys(result).length, 0);
});

// Definim valori sintetice pentru toate filtrele acceptate.
const validFilters = {
  id: "CIT0001",
  type: "Laptop",
  category: "Sisteme-it",
  group: "sisteme",
  model: "Model Test",
  series: "SN123456",
  stockStatus: "Disponibil",
  assignmentMode: "mobile",
  custodianId: "E0001",
  custodianName: "Angajat Test",
  projectId: "PJ0001",
  projectName: "Proiect Test",
  stockroomId: "G001",
  stockroomName: "Gestiune Test",
  originRoomId: "G002",
  ownerDepartmentId: "D002",
  ownerDepartmentName: "Departament Proprietar Test",
  departmentId: "D001",
  departmentName: "Departament Test",
  locationId: "L001",
  locationName: "Locație Test",
};

// Verificăm acoperirea tuturor filtrelor configurate.
test("Toate filtrele configurate au valori de test", () => {
  assert.deepEqual(
    Object.keys(validFilters).sort(),
    Array.from(EQUIPMENT_FILTER_FIELDS).sort(),
  );
});

for (const [field, value] of Object.entries(validFilters)) {
  test(`Acceptă filtrul ${field}`, () => {
    const result = validate({ [field]: value });

    assert.equal(result[field], value);
    assert.equal(Object.keys(result).length, 1);
  });
}

test("Acceptă simultan mai multe filtre", () => {
  const result = validate(validFilters);

  assert.deepEqual({ ...result }, validFilters);
});

// ============================================================
// GRUPURILE DE ECHIPAMENTE
// ============================================================

const validGroups = [
  "sisteme",
  "periferice",
  "componente",
  "accesorii",
  "retea",
  "tablete",
  "telefoane",
];

for (const group of validGroups) {
  test(`Acceptă grupul ${group}`, () => {
    const result = validate({ group });

    assert.equal(result.group, group);
  });
}

test("Respinge grupurile necunoscute", () => {
  expectFilterError(new URLSearchParams({ group: "invalid" }), "group");
});

test("Respinge denumirea categoriei în locul identificatorului grupului", () => {
  expectFilterError(new URLSearchParams({ group: "Sisteme-it" }), "group");
});

test("Permite combinarea grupului cu statusul", () => {
  const result = validate({
    group: "sisteme",
    stockStatus: "Disponibil",
  });

  assert.deepEqual(
    { ...result },
    {
      group: "sisteme",
      stockStatus: "Disponibil",
    },
  );
});

// ============================================================
// STATUSURILE ECHIPAMENTELOR
// ============================================================

// Verificăm toate statusurile operaționale existente.
for (const status of [...statuses, "Neclasificat"]) {
  test(`Acceptă statusul ${status}`, () => {
    const result = validate({
      stockStatus: status,
    });

    assert.equal(result.stockStatus, status);
  });
}

// Respingem statusurile necunoscute sau incorect scrise.
for (const status of [
  "Necunoscut",
  "disponibil",
  "PIERDUT",
  "Activ",
  "Inactiv",
  "123",
]) {
  test(`Respinge statusul invalid "${status}"`, () => {
    expectFilterError(
      new URLSearchParams({ stockStatus: status }),
      "stockStatus",
    );
  });
}

// ============================================================
// MODURILE DE ALOCARE
// ============================================================

for (const mode of ["mobile", "fixed", "unspecified", "none"]) {
  test(`Acceptă modul de alocare ${mode}`, () => {
    const result = validate({
      assignmentMode: mode,
    });

    assert.equal(result.assignmentMode, mode);
  });
}

for (const mode of [
  "Mobilă",
  "Fixă",
  "unknown",
  "personal",
  "MOBILE",
  "null",
]) {
  test(`Respinge modul de alocare invalid "${mode}"`, () => {
    expectFilterError(
      new URLSearchParams({ assignmentMode: mode }),
      "assignmentMode",
    );
  });
}

// ============================================================
// NORMALIZAREA VALORILOR
// ============================================================

test("Elimină spațiile de la începutul și sfârșitul valorii", () => {
  const result = validate({
    model: "   Model Test   ",
  });

  assert.equal(result.model, "Model Test");
});

test("Păstrează spațiile interioare ale valorii", () => {
  const result = validate({
    model: "Model  Test  15",
  });

  assert.equal(result.model, "Model  Test  15");
});

test("Păstrează diacriticele românești", () => {
  const result = validate({
    locationName: "Locație de încercare",
  });

  assert.equal(result.locationName, "Locație de încercare");
});

test("Normalizează statusurile înainte de validare", () => {
  const result = validate({
    stockStatus: "  Pierdut  ",
  });

  assert.equal(result.stockStatus, "Pierdut");
});

// ============================================================
// LIMITELE DE LUNGIME
// ============================================================

const idFields = [
  "id",
  "custodianId",
  "projectId",
  "stockroomId",
  "originRoomId",
  "ownerDepartmentId",
  "departmentId",
  "locationId",
];

for (const field of idFields) {
  test(`Acceptă lungimea maximă pentru ${field}`, () => {
    const value = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_ID_LENGTH);

    const result = validate({ [field]: value });

    assert.equal(result[field], value);
  });

  test(`Respinge depășirea lungimii maxime pentru ${field}`, () => {
    const value = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_ID_LENGTH + 1);

    expectFilterError(new URLSearchParams({ [field]: value }), field);
  });
}

test("Acceptă lungimea maximă a unui filtru textual", () => {
  const value = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_FILTER_LENGTH);

  const result = validate({ model: value });

  assert.equal(result.model, value);
});

test("Respinge depășirea lungimii maxime a unui filtru textual", () => {
  const value = "A".repeat(EQUIPMENT_QUERY_LIMITS.MAX_FILTER_LENGTH + 1);

  expectFilterError(new URLSearchParams({ model: value }), "model");
});

// ============================================================
// VALORI GOALE ȘI PARAMETRI DUPLICAȚI
// ============================================================

for (const field of EQUIPMENT_FILTER_FIELDS) {
  test(`Respinge valoarea goală pentru ${field}`, () => {
    expectFilterError(new URLSearchParams({ [field]: "" }), field);
  });

  test(`Respinge valorile formate exclusiv din spații pentru ${field}`, () => {
    expectFilterError(new URLSearchParams({ [field]: "   " }), field);
  });

  test(`Respinge parametrul duplicat ${field}`, () => {
    const params = new URLSearchParams();

    params.append(field, validFilters[field]);
    params.append(field, validFilters[field]);

    expectFilterError(params, field);
  });
}

// ============================================================
// SEPARAREA RESPONSABILITĂȚILOR
// ============================================================

test("Ignoră parametrii de paginare și sortare", () => {
  const result = validate({
    page: "1",
    pageSize: "50",
    sortBy: "id",
    sortDirection: "desc",
    model: "Model Test",
  });

  assert.deepEqual({ ...result }, { model: "Model Test" });
});

test("Ignoră parametrii care nu reprezintă filtre configurate", () => {
  const result = validate({
    unknown: "test",
    search: "Laptop",
  });

  assert.equal(Object.keys(result).length, 0);
});
