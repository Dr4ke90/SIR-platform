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

// Persoana care efectuează predarea echipamentelor.
const handoverSource = {
  employeeId: "EMP001",
};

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
};

// Definim participanții valizi pentru fiecare tip de mișcare.
const movementCases = [
  {
    type: "handover",
    source: handoverSource,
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

  {
    type: "responsibilityTransfer",
    source: employeeSource,
    destination: {
      employeeId: "EMP002",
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
      () => validateMovementParties("handover", handoverSource, value),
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
      employeeId: "  EMP001  ",
    },
    {
      employeeId: "  EMP002  ",
      projectId: "  PRJ002  ",
      departmentId: "  DEP001  ",
      locationId: "  LOC002  ",
    },
  );

  assert.equal(result.source.employeeId, "EMP001");
  assert.equal(result.destination.employeeId, "EMP002");
  assert.equal(result.destination.projectId, "PRJ002");
  assert.equal("departmentId" in result.destination, false);
  assert.equal("locationId" in result.destination, false);
});

test("Validatorul nu modifică obiectele originale", () => {
  const source = {
    employeeId: "  EMP001  ",
  };

  const destination = {
    ...employeeDestination,
    employeeId: "  EMP002  ",
  };

  validateMovementParties("handover", source, destination);

  assert.equal(source.employeeId, "  EMP001  ");
  assert.equal(destination.employeeId, "  EMP002  ");
});

// ============================================================
// PROTECȚIA PROPRIETĂȚILOR GESTIONATE PE SERVER
// ============================================================

test("Predarea acceptă exclusiv identificatorul persoanei sursă", () => {
  const result = validateMovementParties(
    "handover",
    {
      employeeId: "EMP001",
      stockroomId: "STK001",
      managerId: "EMP999",
      projectId: "PRJ999",
      departmentId: "DEP999",
      locationId: "LOC999",
      snapshot: {},
    },
    employeeDestination,
  );

  assert.deepEqual({ ...result.source }, { employeeId: "EMP001" });
});

test("Exclude proprietățile suplimentare ale angajatului", () => {
  const result = validateMovementParties("handover", handoverSource, {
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

// ============================================================
// SCHIMBAREA RESPONSABILULUI
// ============================================================

// Noul responsabil trebuie să fie diferit de cel actual.
test("SR respinge schimbarea cu același responsabil", () => {
  expectMovementError(
    () =>
      validateMovementParties("responsibilityTransfer", employeeSource, {
        employeeId: employeeSource.employeeId,
      }),
    "destination.employeeId",
  );
});

// Comparăm identificatorii după normalizare.
test("SR detectează același responsabil după eliminarea spațiilor", () => {
  expectMovementError(
    () =>
      validateMovementParties("responsibilityTransfer", employeeSource, {
        employeeId: "  EMP001  ",
      }),
    "destination.employeeId",
  );
});

// Validăm identificatorii obligatorii.
for (const value of [undefined, null, "", "   ", 123, true, {}, []]) {
  test(`SR respinge responsabilul actual invalid ${JSON.stringify(value)}`, () => {
    expectMovementError(
      () =>
        validateMovementParties(
          "responsibilityTransfer",
          {
            ...employeeSource,
            employeeId: value,
          },
          {
            employeeId: "EMP002",
          },
        ),
      "source.employeeId",
    );
  });

  test(`SR respinge responsabilul nou invalid ${JSON.stringify(value)}`, () => {
    expectMovementError(
      () =>
        validateMovementParties("responsibilityTransfer", employeeSource, {
          employeeId: value,
        }),
      "destination.employeeId",
    );
  });

  test(`SR respinge proiectul sursă invalid ${JSON.stringify(value)}`, () => {
    expectMovementError(
      () =>
        validateMovementParties(
          "responsibilityTransfer",
          {
            ...employeeSource,
            projectId: value,
          },
          {
            employeeId: "EMP002",
          },
        ),
      "source.projectId",
    );
  });
}

// Verificăm eliminarea spațiilor exterioare.
test("SR normalizează identificatorii participanților", () => {
  const result = validateMovementParties(
    "responsibilityTransfer",
    {
      employeeId: "  EMP001  ",
      projectId: "  PRJ001  ",
    },
    {
      employeeId: "  EMP002  ",
    },
  );

  assert.equal(result.source.employeeId, "EMP001");
  assert.equal(result.source.projectId, "PRJ001");
  assert.equal(result.destination.employeeId, "EMP002");
});

// ============================================================
// PROTECȚIA CONTEXTULUI ORGANIZAȚIONAL
// ============================================================

// Clientul nu poate modifica proiectul, departamentul
// sau locația prin schimbarea responsabilului.
test("SR elimină contextul organizațional transmis în destinație", () => {
  const result = validateMovementParties(
    "responsibilityTransfer",
    employeeSource,
    {
      employeeId: "EMP002",
      projectId: "PRJ999",
      departmentId: "DEP999",
      locationId: "LOC999",
      stockroomId: "STK999",
    },
  );

  assert.deepEqual(
    { ...result.destination },
    {
      employeeId: "EMP002",
    },
  );
});

// Păstrăm exclusiv proprietățile permise pentru sursă.
test("SR elimină proprietățile suplimentare ale sursei", () => {
  const result = validateMovementParties(
    "responsibilityTransfer",
    {
      ...employeeSource,
      departmentId: "DEP999",
      locationId: "LOC999",
      stockroomId: "STK999",
      employeeName: "Nume modificat",
    },
    {
      employeeId: "EMP002",
    },
  );

  assert.deepEqual({ ...result.source }, employeeSource);
});

// Snapshot-urile participanților trebuie generate pe server.
test("SR elimină snapshot-urile transmise de client", () => {
  const result = validateMovementParties(
    "responsibilityTransfer",
    {
      ...employeeSource,
      snapshot: {
        employeeName: "Responsabil modificat",
      },
    },
    {
      employeeId: "EMP002",
      snapshot: {
        employeeName: "Destinatar modificat",
      },
    },
  );

  assert.equal(Object.hasOwn(result.source, "snapshot"), false);
  assert.equal(Object.hasOwn(result.destination, "snapshot"), false);
});

// Validarea trebuie să păstreze datele originale.
test("SR nu modifică obiectele originale ale participanților", () => {
  const source = {
    employeeId: "  EMP001  ",
    projectId: "  PRJ001  ",
  };

  const destination = {
    employeeId: "  EMP002  ",
    locationId: "LOC999",
  };

  const originalSource = structuredClone(source);
  const originalDestination = structuredClone(destination);

  validateMovementParties("responsibilityTransfer", source, destination);

  assert.deepEqual(source, originalSource);
  assert.deepEqual(destination, originalDestination);
});
