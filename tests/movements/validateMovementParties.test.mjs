import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm clasa reală de erori.
const movementError = loadModule(
  "src/features/movements/server/errors/MovementError.ts",
);

const { MovementError } = movementError;

// Încărcăm utilitarele comune de validare.
const validationHelpers = loadModule(
  "src/features/movements/server/validators/validationHelpers.ts",
  {
    "@/features/movements/server/errors/MovementError": movementError,
  },
);

// Încărcăm validatorul participanților.
const { validateMovementParties } = loadModule(
  "src/features/movements/server/validators/validateMovementParties.ts",
  {
    "@/features/movements/server/errors/MovementError": movementError,

    "@/features/movements/server/validators/validationHelpers":
      validationHelpers,
  },
);

// ============================================================
// DATE SINTETICE PENTRU TESTARE
// ============================================================

const stockroomSource = {
  stockroomId: "STK001",
};

const stockroomDestination = {
  stockroomId: "STK002",
};

const employeeSource = {
  employeeId: "EMP001",
  projectId: "PRJ001",
};

const employeeDestination = {
  employeeId: "EMP002",
  projectId: "PRJ002",
  departmentId: "DEP001",
  locationId: "LOC002",
};

// Definim participanții valizi pentru fiecare tip de mișcare.
const movementCases = [
  {
    type: "handover",
    source: stockroomSource,
    destination: employeeDestination,
  },
  {
    type: "return",
    source: employeeSource,
    destination: stockroomDestination,
  },
  {
    type: "employeeTransfer",
    source: employeeSource,
    destination: employeeDestination,
  },
  {
    type: "stockroomTransfer",
    source: stockroomSource,
    destination: stockroomDestination,
  },
  {
    type: "locationTransfer",
    source: {
      ...employeeSource,
      locationId: "LOC001",
    },
    destination: {
      locationId: "LOC002",
    },
  },
  {
    type: "projectTransfer",
    source: employeeSource,
    destination: {
      projectId: "PRJ002",
    },
  },
];

// Verificăm clasa erorii, codul HTTP și câmpul afectat.
function expectMovementError(callback, field) {
  assert.throws(callback, (error) => {
    assert.ok(error instanceof MovementError);
    assert.equal(error.status, 400);
    assert.equal(error.field, field);

    return true;
  });
}

// ============================================================
// VALIDAREA PARTICIPANȚILOR CORECȚI
// ============================================================

for (const { type, source, destination } of movementCases) {
  test(`Acceptă participanți valizi pentru ${type}`, () => {
    const result = validateMovementParties(type, source, destination);

    assert.equal(result.type, type);
    assert.deepEqual({ ...result.source }, source);
    assert.deepEqual({ ...result.destination }, destination);
  });
}

// ============================================================
// VALIDAREA STRUCTURII DATELOR
// ============================================================

test("Respinge o sursă cu structură invalidă", () => {
  for (const value of [null, undefined, [], 123, "text", true]) {
    expectMovementError(
      () => validateMovementParties("handover", value, employeeDestination),
      "source",
    );
  }
});

test("Respinge o destinație cu structură invalidă", () => {
  for (const value of [null, undefined, [], 123, "text", true]) {
    expectMovementError(
      () => validateMovementParties("handover", stockroomSource, value),
      "destination",
    );
  }
});

test("Respinge tipurile de mișcare necunoscute", () => {
  for (const type of ["", "unknown", "transfer", null, undefined]) {
    expectMovementError(
      () => validateMovementParties(type, stockroomSource, employeeDestination),
      "type",
    );
  }
});

// ============================================================
// VALIDAREA AUTOMATĂ A CÂMPURILOR OBLIGATORII
// ============================================================

for (const { type, source, destination } of movementCases) {
  // Verificăm individual fiecare proprietate obligatorie a sursei.
  for (const field of Object.keys(source)) {
    test(`${type} respinge source.${field} invalid`, () => {
      for (const value of ["", "   ", null, undefined, 123, {}, []]) {
        expectMovementError(
          () =>
            validateMovementParties(
              type,
              {
                ...source,
                [field]: value,
              },
              destination,
            ),
          `source.${field}`,
        );
      }
    });
  }

  // Verificăm individual fiecare proprietate obligatorie
  // a destinației.
  for (const field of Object.keys(destination)) {
    test(`${type} respinge destination.${field} invalid`, () => {
      for (const value of ["", "   ", null, undefined, 123, {}, []]) {
        expectMovementError(
          () =>
            validateMovementParties(type, source, {
              ...destination,
              [field]: value,
            }),
          `destination.${field}`,
        );
      }
    });
  }
}

// ============================================================
// RESTRICȚIILE TRANSFERURILOR
// ============================================================

test("Respinge transferul către același angajat", () => {
  expectMovementError(
    () =>
      validateMovementParties("employeeTransfer", employeeSource, {
        ...employeeDestination,
        employeeId: employeeSource.employeeId,
      }),
    "destination.employeeId",
  );
});

test("Respinge transferul către aceeași gestiune", () => {
  expectMovementError(
    () =>
      validateMovementParties(
        "stockroomTransfer",
        stockroomSource,
        stockroomSource,
      ),
    "destination.stockroomId",
  );
});

test("Respinge transferul către aceeași locație", () => {
  expectMovementError(
    () =>
      validateMovementParties(
        "locationTransfer",
        {
          ...employeeSource,
          locationId: "LOC001",
        },
        {
          locationId: "LOC001",
        },
      ),
    "destination.locationId",
  );
});

test("Respinge transferul către același proiect", () => {
  expectMovementError(
    () =>
      validateMovementParties("projectTransfer", employeeSource, {
        projectId: employeeSource.projectId,
      }),
    "destination.projectId",
  );
});

test("Detectează aceeași gestiune după eliminarea spațiilor", () => {
  expectMovementError(
    () =>
      validateMovementParties(
        "stockroomTransfer",
        { stockroomId: "STK001" },
        { stockroomId: "  STK001  " },
      ),
    "destination.stockroomId",
  );
});

test("Permite transferul între angajați din același proiect", () => {
  const result = validateMovementParties("employeeTransfer", employeeSource, {
    ...employeeDestination,
    projectId: employeeSource.projectId,
  });

  assert.equal(result.source.projectId, result.destination.projectId);

  assert.notEqual(result.source.employeeId, result.destination.employeeId);
});

// ============================================================
// NORMALIZAREA DATELOR
// ============================================================

test("Elimină spațiile din identificatorii participanților", () => {
  const result = validateMovementParties(
    "handover",
    {
      stockroomId: "  STK001  ",
    },
    {
      employeeId: "  EMP002  ",
      projectId: "  PRJ002  ",
      departmentId: "  DEP001  ",
      locationId: "  LOC002  ",
    },
  );

  assert.equal(result.source.stockroomId, "STK001");
  assert.equal(result.destination.employeeId, "EMP002");
  assert.equal(result.destination.projectId, "PRJ002");
  assert.equal(result.destination.departmentId, "DEP001");
  assert.equal(result.destination.locationId, "LOC002");
});

test("Validatorul nu modifică obiectele originale", () => {
  const source = {
    stockroomId: "  STK001  ",
  };

  const destination = {
    ...employeeDestination,
    employeeId: "  EMP002  ",
  };

  validateMovementParties("handover", source, destination);

  assert.equal(source.stockroomId, "  STK001  ");
  assert.equal(destination.employeeId, "  EMP002  ");
});

// ============================================================
// PROTECȚIA PROPRIETĂȚILOR GESTIONATE PE SERVER
// ============================================================

test("Exclude datele suplimentare ale gestiunii", () => {
  const result = validateMovementParties(
    "handover",
    {
      stockroomId: "STK001",
      managerId: "EMP999",
      departmentId: "DEP999",
      locationId: "LOC999",
      snapshot: {},
    },
    employeeDestination,
  );

  assert.deepEqual({ ...result.source }, { stockroomId: "STK001" });
});

test("Exclude proprietățile suplimentare ale angajatului", () => {
  const result = validateMovementParties("handover", stockroomSource, {
    ...employeeDestination,
    employeeName: "Angajat test",
    createdBy: "USR999",
    snapshot: {},
    unauthorizedField: true,
  });

  assert.deepEqual({ ...result.destination }, employeeDestination);
});

test("Transferul între locații exclude schimbarea responsabilului", () => {
  const result = validateMovementParties(
    "locationTransfer",
    {
      ...employeeSource,
      locationId: "LOC001",
    },
    {
      locationId: "LOC002",
      employeeId: "EMP999",
      departmentId: "DEP999",
      projectId: "PRJ999",
    },
  );

  assert.deepEqual({ ...result.destination }, { locationId: "LOC002" });
});

test("Transferul între proiecte exclude schimbarea responsabilului", () => {
  const result = validateMovementParties("projectTransfer", employeeSource, {
    projectId: "PRJ002",
    employeeId: "EMP999",
    departmentId: "DEP999",
    locationId: "LOC999",
  });

  assert.deepEqual({ ...result.destination }, { projectId: "PRJ002" });
});
