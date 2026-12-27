import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm politica reală de autorizare.
const policy = loadModule("src/features/permissions/policy.ts");

// Încărcăm clasa reală pentru erorile interogărilor.
const errorModule = loadModule(
  "src/features/equipment/server/errors/EquipmentQueryError.ts",
);

const { EquipmentQueryError } = errorModule;

// Încărcăm validatorul cu dependențele reale.
const { validateEquipmentFilterAccess } = loadModule(
  "src/features/equipment/server/validators/validateEquipmentFilterAccess.ts",
  {
    "@/features/permissions/policy": policy,
    "@/features/equipment/server/errors/EquipmentQueryError": errorModule,
  },
);

// Construim un utilizator sintetic cu permisiunile solicitate.
function createUser(rights = []) {
  return {
    role: "user",
    rights,
  };
}

// Verificăm tipul erorii, codul HTTP și câmpul respins.
function expectForbidden(user, filters, field) {
  assert.throws(
    () => validateEquipmentFilterAccess(user, filters),
    (error) => {
      assert.ok(error instanceof EquipmentQueryError);
      assert.equal(error.statusCode, 403);
      assert.equal(error.field, field);

      return true;
    },
  );
}

// ============================================================
// FILTRE FĂRĂ RESTRICȚII RELAȚIONALE
// ============================================================

test("Acceptă lipsa filtrelor", () => {
  assert.doesNotThrow(() => {
    validateEquipmentFilterAccess(createUser());
  });
});

test("Acceptă un obiect gol de filtre", () => {
  assert.doesNotThrow(() => {
    validateEquipmentFilterAccess(createUser(), {});
  });
});

test("Acceptă proprietățile directe ale echipamentului", () => {
  assert.doesNotThrow(() => {
    validateEquipmentFilterAccess(createUser(["equipment.view"]), {
      id: "CIT001",
      type: "Laptop",
      category: "Sisteme-it",
      model: "Model Test",
      series: "SN001",
      stockStatus: "Atribuit",
      assignmentMode: "mobile",
    });
  });
});

// ============================================================
// CONFIGURAREA FILTRELOR PROTEJATE
// ============================================================

const protectedFilters = [
  {
    field: "custodianId",
    value: "E001",
    permission: "employees.view",
    unrelatedPermission: "projects.view",
  },
  {
    field: "custodianName",
    value: "Angajat Test",
    permission: "employees.view",
    unrelatedPermission: "projects.view",
  },
  {
    field: "projectId",
    value: "P001",
    permission: "projects.view",
    unrelatedPermission: "employees.view",
  },
  {
    field: "projectName",
    value: "Proiect Test",
    permission: "projects.view",
    unrelatedPermission: "employees.view",
  },
];

// Verificăm aceleași reguli pentru fiecare filtru protejat.
for (const {
  field,
  value,
  permission,
  unrelatedPermission,
} of protectedFilters) {
  test(`Administratorul poate utiliza ${field}`, () => {
    assert.doesNotThrow(() => {
      validateEquipmentFilterAccess(
        { role: "admin", rights: [] },
        { [field]: value },
      );
    });
  });

  test(`Permisiunea ${permission} permite utilizarea ${field}`, () => {
    assert.doesNotThrow(() => {
      validateEquipmentFilterAccess(createUser([permission]), {
        [field]: value,
      });
    });
  });

  test(`Respinge ${field} pentru utilizatorul fără permisiuni`, () => {
    expectForbidden(createUser(), { [field]: value }, field);
  });

  test(`Accesul la inventar nu permite implicit ${field}`, () => {
    expectForbidden(createUser(["equipment.view"]), { [field]: value }, field);
  });

  test(`Permisiunea ${unrelatedPermission} nu permite ${field}`, () => {
    expectForbidden(
      createUser([unrelatedPermission]),
      { [field]: value },
      field,
    );
  });

  test(`Respinge ${field} pentru utilizatorul neautentificat`, () => {
    expectForbidden(null, { [field]: value }, field);
  });

  test(`Ignoră ${field} dacă valoarea este undefined`, () => {
    assert.doesNotThrow(() => {
      validateEquipmentFilterAccess(createUser(), { [field]: undefined });
    });
  });
}

// ============================================================
// COMBINAREA PERMISIUNILOR
// ============================================================

test("Acceptă toate filtrele cu permisiunile necesare", () => {
  const user = createUser([
    "equipment.view",
    "employees.view",
    "projects.view",
  ]);

  assert.doesNotThrow(() => {
    validateEquipmentFilterAccess(user, {
      custodianId: "E001",
      custodianName: "Angajat Test",
      projectId: "P001",
      projectName: "Proiect Test",
    });
  });
});

test("Respinge proiectul când există acces doar la angajați", () => {
  expectForbidden(
    createUser(["employees.view"]),
    {
      custodianId: "E001",
      projectId: "P001",
    },
    "projectId",
  );
});

test("Respinge responsabilul când există acces doar la proiecte", () => {
  expectForbidden(
    createUser(["projects.view"]),
    {
      custodianName: "Angajat Test",
      projectName: "Proiect Test",
    },
    "custodianName",
  );
});

test("Respinge filtrele protejate combinate cu filtre directe", () => {
  expectForbidden(
    createUser(["equipment.view"]),
    {
      type: "Laptop",
      stockStatus: "Atribuit",
      custodianId: "E001",
    },
    "custodianId",
  );
});

// ============================================================
// INTEGRITATEA DATELOR
// ============================================================

test("Nu modifică obiectul original de filtre", () => {
  const filters = Object.freeze({
    custodianId: "E001",
    projectId: "P001",
  });

  const original = structuredClone(filters);

  validateEquipmentFilterAccess(
    createUser(["employees.view", "projects.view"]),
    filters,
  );

  assert.deepEqual(filters, original);
});
