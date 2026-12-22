import assert from "node:assert/strict";
import { test } from "node:test";

import { loadModule } from "../helpers/loadModule.mjs";

// Generăm un eveniment fictiv din istoricul gestiunii.
function createEvent(overrides = {}) {
  return {
    at: "2026-01-10T10:00:00.000Z",
    actor: "U00001",
    action: "Predare",
    from: "Disponibil",
    to: "Atribuit",
    employee: "E00001",
    project: "P00001",
    stockroomId: "G00001",
    departmentId: "D00001",
    locationId: "L00001",
    documentId: "PVP00001",
    reason: "Test operațiune",
    ...overrides,
  };
}

// Configurăm serviciile cu repository-uri simulate.
function setup({ users = [] } = {}) {
  const calls = {
    users: [],
  };

  // Încărcăm regulile reale de permisiuni.
  const policy = loadModule("src/features/permissions/policy.ts");

  // Încărcăm serializerul real.
  const serializer = loadModule(
    "src/features/equipment/server/serializers/serializeStockHistory.ts",
    {
      "server-only": {},
      "@/features/permissions/policy": policy,
    },
  );

  // Simulăm exclusiv citirea utilizatorilor.
  const service = loadModule(
    "src/features/equipment/server/services/stockHistoryService.ts",
    {
      "server-only": {},

      "@/features/users/server/repositories/usersRepo": {
        getUserNamesByIds: async (ids) => {
          calls.users.push([...ids]);
          return users;
        },
      },

      "@/features/equipment/server/serializers/serializeStockHistory":
        serializer,
    },
  );

  return {
    service,
    serializer,
    calls,
  };
}

// Verificăm istoricul inexistent.
test("Istoricul inexistent returnează o listă goală", () => {
  const { serializer } = setup();

  const result = serializer.serializeStockHistory(undefined, { role: "admin" });

  assert.equal(result.length, 0);
});

// Evităm interogările inutile.
test("Istoricul gol nu generează interogări pentru operatori", async () => {
  const { service, calls } = setup();

  const result = await service.getStockHistoryActors([{ stockHistory: [] }]);

  assert.equal(result.size, 0);
  assert.equal(calls.users.length, 0);
});

// Verificăm eliminarea operatorilor duplicați.
test("Operatorii sunt identificați printr-o singură interogare", async () => {
  const { service, calls } = setup();

  await service.getStockHistoryActors([
    {
      stockHistory: [createEvent(), createEvent()],
    },
    {
      stockHistory: [
        createEvent({ actor: "U00002" }),
        createEvent({ actor: "U00002" }),
      ],
    },
  ]);

  assert.equal(calls.users.length, 1);

  assert.deepEqual(calls.users[0], ["U00001", "U00002"]);
});

// Verificăm asocierea numelui operatorului.
test("Numele operatorului este asociat evenimentului", () => {
  const { service } = setup();

  const actors = new Map([["U00001", "Operator Test"]]);

  const result = service.enrichStockHistory([createEvent()], actors);

  assert.equal(result[0].actorName, "Operator Test");
});

// Verificăm operatorii inexistenți.
test("Operatorul inexistent este returnat ca null", () => {
  const { service } = setup();

  const result = service.enrichStockHistory([createEvent()], new Map());

  assert.equal(result[0].actorName, null);
});

// Verificăm accesul administratorului.
test("Administratorul poate consulta informațiile asociate", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory([createEvent()], {
    role: "admin",
  });

  assert.equal(event.employee, "E00001");
  assert.equal(event.project, "P00001");
  assert.equal(event.documentId, "PVP00001");
  assert.equal(event.reason, "Test operațiune");
});

// Verificăm protejarea informațiilor asociate.
test("Utilizatorul fără permisiuni suplimentare primește un istoric filtrat", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory([createEvent()], {
    role: "user",
    rights: ["equipment.view"],
  });

  assert.equal(event.employee, undefined);
  assert.equal(event.project, undefined);
  assert.equal(event.documentId, undefined);
  assert.equal(event.reason, undefined);

  assert.equal(event.action, "Predare");
  assert.equal(event.from, "Disponibil");
  assert.equal(event.to, "Atribuit");
});

// Verificăm independența permisiunilor.
test("Accesul la angajați nu acordă acces la proiecte", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory([createEvent()], {
    role: "user",
    rights: ["equipment.view", "employees.view"],
  });

  assert.equal(event.employee, "E00001");
  assert.equal(event.project, undefined);
});

// Verificăm permisiunile specifice documentelor.
test("Predarea, returul și recepția au permisiuni separate", () => {
  const { serializer } = setup();

  const documents = [
    {
      action: "Predare",
      permission: "handovers.view",
    },
    {
      action: "Retur",
      permission: "returns.view",
    },
    {
      action: "Recepție",
      permission: "entries.view",
    },
  ];

  for (const document of documents) {
    for (const access of documents) {
      const [event] = serializer.serializeStockHistory(
        [createEvent({ action: document.action })],
        {
          role: "user",
          rights: ["equipment.view", access.permission],
        },
      );

      const allowed = document.permission === access.permission;

      assert.equal(event.documentId, allowed ? "PVP00001" : undefined);
    }
  }
});

// Verificăm eliminarea proprietăților interne.
test("Serializerul elimină identificatorul operatorului și câmpurile interne", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory(
    [
      createEvent({
        actorName: "Operator Test",
        internalField: "test",
      }),
    ],
    { role: "admin" },
  );

  assert.equal("actor" in event, false);
  assert.equal("internalField" in event, false);
  assert.equal(event.actorName, "Operator Test");
});

// Verificăm păstrarea motivului schimbării de status.
test("Schimbarea statusului păstrează motivul operațiunii", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory(
    [
      createEvent({
        action: "Schimbare status",
        documentId: undefined,
        from: "Defect",
        to: "În service",
        reason: "Reparație necesară",
      }),
    ],
    {
      role: "user",
      rights: ["equipment.view"],
    },
  );

  assert.equal(event.reason, "Reparație necesară");
  assert.equal(event.from, "Defect");
  assert.equal(event.to, "În service");
});

// Verificăm fluxul complet de pregătire a istoricului.
test("Pregătirea istoricului identifică operatorii și filtrează datele", async () => {
  const { service, calls } = setup({
    users: [
      {
        id: "U00001",
        name: "Operator Test",
      },
    ],
  });

  const equipment = [
    {
      id: "CIT00001",
      model: "Model Test",
      stockHistory: [createEvent()],
    },
  ];

  const [result] = await service.prepareEquipmentHistory(equipment, {
    role: "user",
    rights: ["equipment.view"],
  });

  assert.equal(result.id, "CIT00001");
  assert.equal(result.model, "Model Test");

  assert.equal(result.stockHistory[0].actorName, "Operator Test");

  assert.equal("actor" in result.stockHistory[0], false);
  assert.equal(result.stockHistory[0].employee, undefined);
  assert.equal(calls.users.length, 1);

  // Verificăm că datele originale nu au fost modificate.
  assert.equal(equipment[0].stockHistory[0].actor, "U00001");
});

// --------------------------------------------------
// Istoricul modului de alocare
// --------------------------------------------------

for (const assignmentMode of ["mobile", "fixed"]) {
  test(`Istoricul păstrează alocarea ${assignmentMode}`, () => {
    const { serializer } = setup();

    const [event] = serializer.serializeStockHistory(
      [
        createEvent({
          action: "Stabilire mod de alocare",
          assignmentMode,
          documentId: undefined,
          from: undefined,
          to: undefined,
          reason: "Clasificare inițială",
        }),
      ],
      { role: "admin" },
    );

    assert.equal(event.action, "Stabilire mod de alocare");
    assert.equal(event.assignmentMode, assignmentMode);
    assert.equal(event.reason, "Clasificare inițială");
    assert.equal(event.from, undefined);
    assert.equal(event.to, undefined);
    assert.equal("actor" in event, false);
  });
}

// Evenimentele existente trebuie să rămână compatibile.
test("Istoricul vechi fără mod de alocare este acceptat", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory([createEvent()], {
    role: "admin",
  });

  assert.equal(event.assignmentMode, undefined);
  assert.equal(event.action, "Predare");
});

// Verificăm respectarea permisiunilor existente.
test("Modul de alocare este vizibil fără acces la angajați și proiecte", () => {
  const { serializer } = setup();

  const [event] = serializer.serializeStockHistory(
    [
      createEvent({
        action: "Stabilire mod de alocare",
        assignmentMode: "mobile",
        documentId: undefined,
        reason: "Clasificare inițială",
      }),
    ],
    {
      role: "user",
      rights: ["equipment.view"],
    },
  );

  assert.equal(event.assignmentMode, "mobile");
  assert.equal(event.employee, undefined);
  assert.equal(event.project, undefined);
  assert.equal("actor" in event, false);
});

// Modul actual al echipamentului nu trebuie să rescrie istoricul.
test("Istoricul păstrează modul de alocare de la momentul operațiunii", async () => {
  const { service } = setup();

  const equipment = [
    {
      id: "CIT00001",
      assignmentMode: "fixed",
      stockHistory: [
        createEvent({
          action: "Stabilire mod de alocare",
          assignmentMode: "mobile",
          documentId: undefined,
        }),
      ],
    },
  ];

  const [result] = await service.prepareEquipmentHistory(equipment, {
    role: "admin",
  });

  assert.equal(result.assignmentMode, "fixed");
  assert.equal(result.stockHistory[0].assignmentMode, "mobile");
});
