import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

import { loadMovementParticipantService } from "../helpers/loadMovementParticipantService.mjs";

import { loadMovementEquipmentService } from "../helpers/loadMovementEquipmentService.mjs";

import {
  createEmployee,
  createManager,
  createInactiveEmployee,
  createProject,
  createStockroom,
  createAdminActor,
  createActiveSession,
  createParticipantFixtures,
} from "../fixtures/movementParticipantFixtures.mjs";

import { createEquipment } from "../fixtures/movementEquipmentFixtures.mjs";

// ============================================================
// ÎNCĂRCAREA CONSTRUCTORILOR
// ============================================================

const serverPath = "src/features/movements/server";
const serverAlias = "@/features/movements/server";

const movementError = loadModule(`${serverPath}/errors/MovementError.ts`);

const snapshotBuilder = loadModule(
  `${serverPath}/builders/buildMovementItemSnapshot.ts`,
);

const baseBuilder = loadModule(
  `${serverPath}/builders/buildBaseMovementItem.ts`,
  {
    [`${serverAlias}/errors/MovementError`]: movementError,
    [`${serverAlias}/builders/buildMovementItemSnapshot`]: snapshotBuilder,
  },
);

const handoverBuilder = loadModule(
  `${serverPath}/builders/buildHandoverMovementItem.ts`,
  {
    [`${serverAlias}/builders/buildBaseMovementItem`]: baseBuilder,
  },
);

const employeeBuilder = loadModule(
  `${serverPath}/builders/buildEmployeeMovementParty.ts`,
);

// ============================================================
// CONFIGURAREA SCENARIILOR DE TEST
// ============================================================

// Încărcăm serviciile reale cu date sintetice independente.
function createService({
  equipment = [createEquipment()],
  participants = {},
} = {}) {
  const participantService = loadMovementParticipantService(
    createParticipantFixtures(participants),
  );

  const equipmentService = loadMovementEquipmentService({
    equipment,
  });

  const service = loadModule(
    `${serverPath}/services/prepareHandover.service.ts`,
    {
      "@/features/permissions/policy": loadModule(
        "src/features/permissions/policy.ts",
      ),

      [`${serverAlias}/errors/MovementError`]: movementError,
      [`${serverAlias}/services/movementParticipant.service`]:
        participantService,

      [`${serverAlias}/services/movementEquipment.service`]: equipmentService,

      [`${serverAlias}/builders/buildEmployeeMovementParty`]: employeeBuilder,

      [`${serverAlias}/builders/buildHandoverMovementItem`]: handoverBuilder,
    },
  );

  return {
    ...service,
    participantCalls: participantService.calls,
    equipmentCalls: equipmentService.calls,
  };
}

// Construim o cerere validă de predare.
function createInput(overrides = {}) {
  return {
    type: "handover",

    source: {
      employeeId: createManager().id,
    },

    destination: {
      employeeId: createEmployee().id,
      projectId: createProject().id,
    },

    items: [
      {
        equipmentId: createEquipment().id,
        condition: "Bun",
        assignmentMode: "mobile",
        notes: "Observație articol",
      },
    ],

    notes: "Observație generală",

    ...overrides,
  };
}

// Verificăm erorile propagate de serviciile de business.
async function expectMovementError(callback, status, field) {
  await assert.rejects(callback, (error) => {
    assert.equal(error.name, "MovementError");
    assert.equal(error.status, status);

    if (field) {
      assert.equal(error.field, field);
    }

    return true;
  });
}

// ============================================================
// PREGĂTIREA DOCUMENTULUI
// ============================================================

test("Pregătește corect documentul de predare", async () => {
  const service = createService();
  const input = createInput();

  const { document, equipment } = await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(document.type, "handover");
  assert.equal(document.notes, input.notes);
  assert.equal(document.items.length, 1);
  assert.equal(equipment.length, 1);

  assert.equal(document.source.kind, "employee");
  assert.equal(document.destination.kind, "employee");

  // Gestionarul este persoana care predă echipamentele.
  assert.equal(document.source.employeeId, createManager().id);
  assert.equal(document.source.projectId, null);

  assert.equal(
    document.items[0].snapshot.stockroomId,
    equipment[0].stockroomId,
  );

  assert.equal(document.destination.employeeId, input.destination.employeeId);

  assert.equal(document.destination.projectId, input.destination.projectId);
});

test("Construiește snapshot-urile participanților", async () => {
  const service = createService();

  const { document } = await service.prepareHandover(
    createInput(),
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(document.source.snapshot.employeeName, createManager().name);

  assert.equal(
    document.items[0].snapshot.stockroomName,
    createStockroom().name,
  );

  assert.equal(
    document.destination.snapshot.employeeName,
    createEmployee().name,
  );

  assert.equal(document.destination.snapshot.projectName, createProject().name);
});

test("Construiește snapshot-ul echipamentului", async () => {
  const service = createService();

  const { document } = await service.prepareHandover(
    createInput(),
    createAdminActor(),
    createActiveSession(),
  );

  const item = document.items[0];
  const equipment = createEquipment();

  assert.equal(item.equipmentId, equipment.id);
  assert.equal(item.snapshot.model, equipment.model);
  assert.equal(item.snapshot.series, equipment.series);
  assert.equal(item.assignmentMode, "mobile");
  assert.equal(item.snapshot.assignmentMode, null);
  assert.equal(item.condition, "Bun");
  assert.equal(item.notes, "Observație articol");
});

test("Permite alocarea fixă la predare", async () => {
  const service = createService();
  const input = createInput();

  input.items[0].assignmentMode = "fixed";

  const { document } = await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(document.items[0].assignmentMode, "fixed");
});

test("Păstrează observațiile generale și individuale separat", async () => {
  const service = createService();
  const input = createInput();

  const { document } = await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(document.notes, input.notes);
  assert.equal(document.items[0].notes, input.items[0].notes);
});

// ============================================================
// PREDAREA MAI MULTOR ECHIPAMENTE
// ============================================================

test("Păstrează ordinea articolelor și alocările individuale", async () => {
  const first = createEquipment({
    id: "CIT0001",
    model: "Laptop Test",
  });

  const second = createEquipment({
    id: "CIT0002",
    model: "Monitor Test",
  });

  // Simulăm o ordine diferită în repository.
  const service = createService({
    equipment: [second, first],
  });

  const input = createInput({
    items: [
      {
        equipmentId: first.id,
        condition: "Bun",
        assignmentMode: "mobile",
      },
      {
        equipmentId: second.id,
        condition: "Bun",
        assignmentMode: "fixed",
      },
    ],
  });

  const { document, equipment } = await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(document.items.length, 2);

  assert.equal(document.items[0].equipmentId, first.id);
  assert.equal(document.items[0].snapshot.model, first.model);
  assert.equal(document.items[0].assignmentMode, "mobile");

  assert.equal(document.items[1].equipmentId, second.id);
  assert.equal(document.items[1].snapshot.model, second.model);
  assert.equal(document.items[1].assignmentMode, "fixed");

  assert.equal(equipment[0].id, first.id);
  assert.equal(equipment[1].id, second.id);

  // Întregul lot trebuie încărcat printr-o singură cerere.
  assert.equal(service.equipmentCalls.assets.length, 1);
});

// ============================================================
// VALIDAREA PARTICIPANȚILOR
// ============================================================

test("Respinge predarea către un angajat inactiv", async () => {
  const service = createService();
  const input = createInput();

  input.destination.employeeId = createInactiveEmployee().id;

  await expectMovementError(
    () =>
      service.prepareHandover(input, createAdminActor(), createActiveSession()),
    409,
    "destination.employeeId",
  );

  assert.equal(service.equipmentCalls.assets.length, 0);
});

test("Respinge predarea către un angajat inexistent", async () => {
  const service = createService();
  const input = createInput();

  input.destination.employeeId = "E9999";

  await expectMovementError(
    () =>
      service.prepareHandover(input, createAdminActor(), createActiveSession()),
    404,
    "destination.employeeId",
  );
});

test("Respinge un proiect inexistent", async () => {
  const service = createService();
  const input = createInput();

  input.destination.projectId = "PJ9999";

  await expectMovementError(
    () =>
      service.prepareHandover(input, createAdminActor(), createActiveSession()),
    404,
    "destination.projectId",
  );
});

test("Respinge un proiect neasociat primitorului", async () => {
  const project = createProject({
    id: "PJ0002",
  });

  const service = createService({
    participants: {
      projects: [project],
    },
  });

  const input = createInput();

  input.destination.projectId = project.id;

  await expectMovementError(
    () =>
      service.prepareHandover(input, createAdminActor(), createActiveSession()),
    409,
    "destination.projectId",
  );

  assert.equal(service.equipmentCalls.assets.length, 0);
});

// ============================================================
// VALIDAREA ECHIPAMENTELOR
// ============================================================

test("Respinge un echipament dintr-o gestiune inexistentă", async () => {
  const service = createService({
    equipment: [
      createEquipment({
        stockroomId: "GESTIUNE-INEXISTENTA",
      }),
    ],
  });

  await expectMovementError(
    () =>
      service.prepareHandover(
        createInput(),
        createAdminActor(),
        createActiveSession(),
      ),
    403,
    "items",
  );
});

for (const stockStatus of [
  "Atribuit",
  "Defect",
  "În service",
  "De casat",
  "Pierdut",
  "Casat",
]) {
  test(`Respinge predarea echipamentului cu statusul ${stockStatus}`, async () => {
    const service = createService({
      equipment: [
        createEquipment({
          stockStatus,
          custodianId: stockStatus === "Atribuit" ? "E0002" : null,
        }),
      ],
    });

    await expectMovementError(
      () =>
        service.prepareHandover(
          createInput(),
          createAdminActor(),
          createActiveSession(),
        ),
      409,
      "items.0.equipmentId",
    );
  });
}

test("Respinge întreaga predare dacă un articol este neeligibil", async () => {
  const service = createService({
    equipment: [
      createEquipment({ id: "CIT0001" }),
      createEquipment({
        id: "CIT0002",
        stockStatus: "Defect",
      }),
    ],
  });

  const input = createInput({
    items: [
      {
        equipmentId: "CIT0001",
        condition: "Bun",
        assignmentMode: "mobile",
      },
      {
        equipmentId: "CIT0002",
        condition: "Bun",
        assignmentMode: "fixed",
      },
    ],
  });

  await expectMovementError(
    () =>
      service.prepareHandover(input, createAdminActor(), createActiveSession()),
    409,
    "items.1.equipmentId",
  );
});

// ============================================================
// INTEGRITATE ȘI PERFORMANȚĂ
// ============================================================

test("Utilizează aceeași sesiune pentru toate citirile", async () => {
  const service = createService();
  const session = createActiveSession();

  await service.prepareHandover(createInput(), createAdminActor(), session);

  const calls = [
    ...service.participantCalls.employees,
    ...service.participantCalls.projects,
    ...service.participantCalls.stockrooms,
    ...service.participantCalls.departments,
    ...service.participantCalls.locations,
    ...service.equipmentCalls.assets,
  ];

  assert.ok(calls.length > 0);

  for (const call of calls) {
    assert.equal(call.session, session);
  }
});

test("Păstrează echipamentele originale pentru generarea logurilor", async () => {
  const service = createService();

  const { equipment } = await service.prepareHandover(
    createInput(),
    createAdminActor(),
    createActiveSession(),
  );

  assert.equal(equipment[0].stockStatus, "Disponibil");
  assert.equal(equipment[0].custodianId, null);
  assert.equal(equipment[0].projectId, null);
  assert.equal(equipment[0].stockroomId, createStockroom().id);
});

test("Nu modifică cererea originală", async () => {
  const service = createService();
  const input = createInput();
  const original = structuredClone(input);

  await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  assert.deepEqual(input, original);
});

// ============================================================
// PERMISIUNILE OPERATORULUI
// ============================================================

test("Respinge operatorul fără drept de creare a predării", async () => {
  const service = createService();

  const actor = {
    id: "U0002",
    role: "user",
    rights: [],
  };

  await expectMovementError(
    () => service.prepareHandover(createInput(), actor, createActiveSession()),
    403,
  );

  // Respingem cererea înainte de citirea entităților.
  assert.equal(service.participantCalls.stockrooms.length, 0);
  assert.equal(service.equipmentCalls.assets.length, 0);
});

test("Respinge gestionarul fără drept de modificare a echipamentului", async () => {
  const service = createService();

  const actor = {
    id: createStockroom().accountId,
    employeeId: createManager().id,
    role: "user",
    rights: ["handovers.view", "handovers.create"],
  };

  await expectMovementError(
    () => service.prepareHandover(createInput(), actor, createActiveSession()),
    403,
    "items.0.equipmentId",
  );
});

test("Permite predarea gestionarului cu drepturile necesare", async () => {
  const service = createService();

  const actor = {
    id: createStockroom().accountId,
    employeeId: createManager().id,
    role: "user",
    rights: [
      "handovers.view",
      "handovers.create",
      "equipment.view",
      "equipment.edit",
      "employees.view",
      "projects.view",
    ],
  };

  const result = await service.prepareHandover(
    createInput(),
    actor,
    createActiveSession(),
  );

  assert.equal(result.document.type, "handover");
  assert.equal(result.document.items.length, 1);
});

test("Drepturile pentru echipamente IT nu permit predarea tabletelor", async () => {
  const service = createService({
    equipment: [
      createEquipment({
        id: "CTB0001",
        type: "Tableta",
        category: "Tablete",
      }),
    ],
  });

  const actor = {
    id: createStockroom().accountId,
    employeeId: createManager().id,
    role: "user",
    rights: [
      "handovers.view",
      "handovers.create",
      "equipment.view",
      "equipment.edit",
      "employees.view",
      "projects.view",
    ],
  };

  const input = createInput();

  input.items[0].equipmentId = "CTB0001";

  await expectMovementError(
    () => service.prepareHandover(input, actor, createActiveSession()),
    403,
    "items.0.equipmentId",
  );
});

// ============================================================
// PREDAREA DIN GESTIUNI MULTIPLE
// ============================================================

test("Permite predarea echipamentelor din două gestiuni", async () => {
  const firstRoom = createStockroom();

  const secondRoom = createStockroom({
    id: "G002",
    name: "Tablete",
    managerId: "E0004",
    accountId: "U0003",
  });

  const first = createEquipment({
    id: "CIT0001",
    stockroomId: firstRoom.id,
  });

  const second = createEquipment({
    id: "CIT0002",
    stockroomId: secondRoom.id,
  });

  const service = createService({
    equipment: [first, second],

    participants: {
      stockrooms: [firstRoom, secondRoom],
    },
  });

  const input = createInput({
    items: [
      {
        equipmentId: first.id,
        condition: "Bun",
        assignmentMode: "mobile",
      },
      {
        equipmentId: second.id,
        condition: "Bun",
        assignmentMode: "fixed",
      },
    ],
  });

  const { document } = await service.prepareHandover(
    input,
    createAdminActor(),
    createActiveSession(),
  );

  // Verificăm participanții documentului.
  assert.equal(document.source.employeeId, input.source.employeeId);

  assert.equal(document.destination.employeeId, input.destination.employeeId);

  // Verificăm gestiunea individuală a fiecărui echipament.
  assert.equal(document.items.length, 2);

  assert.equal(document.items[0].snapshot.stockroomId, firstRoom.id);

  assert.equal(document.items[0].snapshot.stockroomName, firstRoom.name);

  assert.equal(document.items[1].snapshot.stockroomId, secondRoom.id);

  assert.equal(document.items[1].snapshot.stockroomName, secondRoom.name);

  // Fiecare gestiune trebuie autorizată o singură dată.
  assert.equal(service.participantCalls.stockrooms.length, 2);
});

// ============================================================
// VERIFICAREA IDENTITĂȚII PREDĂTORULUI
// ============================================================

test("Respinge predarea pentru un cont fără angajat asociat", async () => {
  const service = createService();

  const actor = {
    id: createStockroom().accountId,
    employeeId: null,
    role: "user",
    rights: ["handovers.view", "handovers.create"],
  };

  await expectMovementError(
    () => service.prepareHandover(createInput(), actor, createActiveSession()),
    403,
  );

  // Respingem operațiunea înainte de încărcarea echipamentelor.
  assert.equal(service.equipmentCalls.assets.length, 0);
});

test("Respinge predarea în numele altui angajat", async () => {
  const service = createService();

  const actor = {
    id: createStockroom().accountId,
    employeeId: createManager().id,
    role: "user",
    rights: ["handovers.view", "handovers.create"],
  };

  const input = createInput();

  // Simulăm modificarea neautorizată a predătorului.
  input.source.employeeId = "E9999";

  await expectMovementError(
    () => service.prepareHandover(input, actor, createActiveSession()),
    403,
    "source.employeeId",
  );

  assert.equal(service.equipmentCalls.assets.length, 0);
});

test("Administratorul poate preda în numele altui angajat", async () => {
  const service = createService();

  const actor = {
    ...createAdminActor(),
    employeeId: "E9999",
  };

  const input = createInput();

  const { document } = await service.prepareHandover(
    input,
    actor,
    createActiveSession(),
  );

  assert.equal(document.source.employeeId, input.source.employeeId);
  assert.notEqual(document.source.employeeId, actor.employeeId);
});
