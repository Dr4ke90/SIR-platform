import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";

// Încărcăm numai configurația și regulile pure, fără Next.js sau MongoDB.
const modules = {};

modules["node:util"] = { isDeepStrictEqual };

function load(path) {
  const file = new URL("../../" + path + ".ts", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), name);
      return modules[name];
    },
  });
  return exports;
}

const types = (modules["../types/equipmentAssignment.type"] = load(
  "src/features/equipment/types/equipmentAssignment.type",
));

// Încărcăm utilitarul pentru recuperarea statusului anterior.
modules["@/features/equipment/utils/getStatusBeforeLoss"] = load(
  "src/features/equipment/utils/getStatusBeforeLoss",
);
const rules = (modules["./custodyRules"] = load(
  "src/features/equipment/utils/custodyRules",
));

// Încărcăm regula de determinare a departamentului proprietar.
modules["@/features/equipment/utils/resolveOwnerDepartment"] = load(
  "src/features/equipment/utils/resolveOwnerDepartment",
);

const { received, technicalFields } = load(
  "src/features/equipment/utils/receive",
);
const item = { id: "CIT1", ...rules.inStock("G1") };
const personal = { id: "CIT2", ...rules.assign("G1", "E1", "P1", "D1", "L1") };

test("Recepția ignoră custodia și istoricul trimise de client", () => {
  const entry = received(
    { ...personal, stockHistory: [{}] },
    { id: "G2", departmentId: "D2" },
    "U1",
    "A1",
  );
  assert.equal(entry.custodianId, null);
  assert.equal(entry.projectId, null);
  assert.equal(entry.stockroomId, "G2");
  assert.equal(entry.stockHistory.length, 1);
  assert.equal(entry.stockHistory[0].actor, "U1");
});
test("Gestionarul are personal doar bunul primit prin predare", () => {
  const items = [item, personal, rules.inStock("G1"), rules.inStock("G1")];

  // Un singur echipament se află în custodia angajatului.
  assert.equal(items.filter((x) => x.custodianId === "E1").length, 1);

  // Toate cele patru echipamente aparțin aceleiași gestiuni.
  assert.equal(items.filter((x) => x.stockroomId === "G1").length, 4);

  // Trei echipamente sunt disponibile pentru predare.
  assert.equal(items.filter((x) => x.stockStatus === "Disponibil").length, 3);

  // Predarea păstrează gestiunea administrativă.
  assert.equal(personal.stockroomId, "G1");
});
test("Predare exclusiv din stoc disponibil, retur din proiectul și custodia corecte", () => {
  assert.ok(rules.canMove(item, false, "G1", "E1", "P1"));
  assert.ok(!rules.canMove(item, false, "G2", "E1", "P1"));
  assert.ok(!rules.canMove(rules.inStock("G1", true), false, "G1", "E1", "P1"));
  assert.ok(rules.canMove(personal, true, "G1", "E1", "P1"));
  assert.ok(!rules.canMove(personal, true, "G1", "E2", "P1"));
  assert.ok(!rules.canMove(personal, true, "G1", "E1", "P2"));
  assert.ok(!rules.canMove(personal, true, "G2", "E1", "P1"));
});
test("Schimbarea justificată a statusului nu poate ocoli documentele", () => {
  assert.ok(!rules.validChange(item, "Defect", "  "));
  assert.ok(rules.validChange(item, "Defect", "Ecran spart"));
  assert.ok(!rules.validChange(item, "Atribuit", "test"));
  assert.ok(!rules.validChange(personal, "Disponibil", "test"));
  assert.ok(
    !rules.validChange({ ...item, stockStatus: "Casat" }, "Disponibil", "test"),
  );
  assert.equal(types.stockLabel({ custodianId: "E0000" }), "Neclasificat");
});
test("Nu acceptăm liste goale, duplicate sau prefixe necunoscute", () => {
  for (const list of [[], ["CIT1", "CIT1"], ["X1"]])
    assert.ok(!rules.distinctIds(list));
  assert.ok(rules.distinctIds(["CIT1", "CTB1", "CTM1"]));
});
test("Editarea obișnuită nu poate rescrie alocarea sau istoricul", () => {
  assert.deepEqual(
    Object.keys(
      technicalFields({
        ...personal,
        model: "Laptop",
        stockHistory: [],
        pvRef: [],
      }),
    ),
    ["model"],
  );
});

// Înlocuim exclusiv accesul la persistență. Serviciile și permisiunile sunt reale.
function fixture(overrides = {}) {
  // Memorăm separat evenimentele operaționale și logurile.
  const events = [];
  const changeLogs = [];

  // Simulăm o sesiune MongoDB cu tranzacție activă.
  const session = {
    inTransaction: () => true,
  };

  // Gestiunea utilizată pentru testarea operațiunilor de custodie.
  const room = {
    id: "G1",
    kind: "stockrooms",
    accountId: "U1",
    managerId: "E9",
    departmentId: "D1",
  };
  const model = { default: { exists: () => ({ session: () => true }) } };
  // Utilizăm funcțiile native pentru generarea identificatorilor
  // și compararea valorilor.
  modules["node:crypto"] = { randomUUID };
  modules["node:util"] = { isDeepStrictEqual };

  // Încărcăm configurația reală a proprietăților monitorizate.
  modules["@/features/equipment/constants/equipmentTrackedFields"] = load(
    "src/features/equipment/constants/equipmentTrackedFields",
  );

  // Încărcăm implementarea reală de comparare a proprietăților.
  modules["@/features/logs/server/utils/getFieldChanges"] = load(
    "src/features/logs/server/utils/getFieldChanges",
  );

  // Simulăm exclusiv persistența logurilor.
  modules["@/features/logs/server/repo/changeLogRepo"] = {
    createChangeLog: async (log, session) => {
      changeLogs.push({
        log,
        session,
      });
    },
  };

  // Simulăm dependența necesară citirii autorilor logurilor.
  modules["@/features/users/server/repositories/usersRepo"] = {
    getUserNamesByIds: async () => [],
  };

  // Încărcăm serviciul real de înregistrare a modificărilor.
  modules["@/features/logs/server/service/changeLogService"] = load(
    "src/features/logs/server/service/changeLogService",
  );
  modules["@/features/permissions/policy"] = load(
    "src/features/permissions/policy",
  );
  modules["@/features/employees/server/models/employee.model"] = model;
  modules["@/features/projects/server/models/project.model"] = model;
  modules["@/features/users/server/models/user.model"] = model;
  modules["../.../types/equipmentAssignment.type"] = types;
  modules["../../types/equipmentAssignment.type"] = types;
  modules["../../utils/custodyRules"] = rules;
  modules["@/features/departments/server/services/departmentService"] = {
    getDepartment: () => ({ name: "IT" }),
  };
  modules["@/features/locations/server/services/locationService"] = {
    getLocation: () => ({ name: "Sediu" }),
  };
  modules["../repositories/stockroomRepo"] = {
    get: () => room,
    managerTaken: () => false,
    lockRoom: () => room,
    changeManager: (_, managerId, accountId, event) => {
      Object.assign(room, { managerId, accountId });
      events.push(event);
      return { matchedCount: 1 };
    },
  };
  modules["../repositories/equipmentCustodyRepo"] = {
    assets: (ids) =>
      [
        { ...item, ...overrides },
        personal,
        { id: "CTB3", custodianId: "E0000" },
        { id: "CTB4", custodianId: "E7" },
      ].filter((x) => ids.includes(x.id)),
    // Memorăm inclusiv sesiunea utilizată pentru actualizare.
    record: (id, values, event, session) => {
      events.push({
        id,
        values,
        event,
        session,
      });

      return { matchedCount: 1 };
    },
  };
  const directory = (modules[
    "@/features/stockrooms/server/services/stockroomService"
  ] = load("src/features/stockrooms/server/services/stockroomService"));
  const custody = (modules["./equipmentCustodyService"] = load(
    "src/features/equipment/server/services/equipmentCustodyService",
  ));
  const service = {
    ...custody,
    ...load("src/features/equipment/server/services/equipmentStatusService"),
  };
  return {
    events,
    changeLogs,
    session,
    room,
    ...directory,
    ...service,
  };
}
const actor = {
  id: "U1",
  role: "user",
  rights: ["equipment.view", "equipment.edit"],
};
const doc = {
  id: "R1",
  date: "2026-01-02",
  eqList: ["CIT2"],
  stockroomId: "G1",
  projectId: "P1",
  handoverPersonId: "E1",
};

test("Returul defect păstrează semnatarul pe document și motivul în notițe și istoric", async () => {
  const f = fixture();
  const result = await f.move(
    actor,
    { ...doc, defects: ["CIT2"], reason: "Ecran spart" },
    true,
    {},
  );
  assert.equal(result.recipientPersonId, "E9");
  assert.equal(f.events[0].values.custodianId, null);
  assert.equal(f.events[0].values.projectId, null);
  assert.equal(f.events[0].values.stockStatus, "Defect");
  assert.equal(Object.hasOwn(f.events[0].values, "notes"), false);
  assert.equal(f.events[0].event.reason, "Ecran spart");
});
test("Refuză gestiuni străine, drepturi insuficiente, liste incomplete și defecte fără explicație", async () => {
  const f = fixture();
  await assert.rejects(f.move({ ...actor, id: "U2" }, doc, true, {}));
  await assert.rejects(f.move({ ...actor, rights: [] }, doc, true, {}));
  await assert.rejects(
    f.move(actor, { ...doc, eqList: ["CIT2", "CIT3"] }, true, {}),
  );
  await assert.rejects(f.move(actor, { ...doc, defects: ["CIT2"] }, true, {}));
  assert.equal(f.events.length, 0);
});
test("Schimbarea gestionarului revocă accesul vechi și nu mută articole", async () => {
  const f = fixture();
  await f.saveStockroom(
    { id: "A", role: "admin" },
    {
      kind: "stockrooms",
      id: "G1",
      managerId: "E8",
      accountId: "U2",
      previous: "E9",
      previousAccount: "U1",
      reason: "Înlocuire",
    },
    "G1",
  );
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].previous, "E9");
  assert.equal(f.allowed(actor, f.room), false);
  assert.equal(f.allowed({ ...actor, id: "U2" }, f.room), true);
  assert.equal(f.allowed({ role: "admin", id: "A" }, f.room), true);
});
test("Statusul se salvează împreună cu explicația, fără schimbarea gestiunii", async () => {
  const f = fixture();

  // CIT1 este disponibil în gestiunea G1.
  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Nu pornește",
    },
    f.session,
  );

  assert.equal(f.events[0].values.stockStatus, "Defect");
  assert.equal(f.events[0].event.reason, "Nu pornește");

  assert.equal(Object.hasOwn(f.events[0].values, "notes"), false);

  assert.ok(!("custodianId" in f.events[0].values));
  assert.ok(!("stockroomId" in f.events[0].values));
});

test("Un articol vechi poate fi preluat defect doar de administrator", async () => {
  const f = fixture();
  const body = { stockroomId: "G1", status: "Defect", reason: "Ecran spart" };
  await assert.rejects(
    f.changeStatus(
      { ...actor, rights: ["tablets.edit", "tablets.view"] },
      "CTB3",
      body,
      f.session,
    ),
  );
  await f.changeStatus({ role: "admin", id: "A" }, "CTB3", body, f.session);
  assert.equal(f.events[0].values.stockroomId, "G1");
  assert.equal(f.events[0].values.stockStatus, "Defect");
  assert.equal(f.events[0].values.custodianId, null);

  // Proprietarul este stabilit din departamentul gestiunii.
  assert.equal(f.events[0].values.ownerDepartmentId, "D1");

  // Echipamentul nu are încă un departament utilizator.
  assert.equal(f.events[0].values.departmentId, null);

  // Istoricul păstrează proprietarul stabilit la preluare.
  assert.equal(f.events[0].event.ownerDepartmentId, "D1");
});
test("Articolele vechi atribuite necesită retur înainte de schimbarea statusului", async () => {
  const f = fixture();

  const admin = {
    role: "admin",
    id: "A",
  };

  // Nici administratorul nu poate modifica manual
  // statusul unui echipament aflat la un angajat.
  for (const status of ["Disponibil", "Defect", "De casat"]) {
    await assert.rejects(
      f.changeStatus(
        admin,
        "CTB4",
        {
          stockroomId: "G1",
          status,
          reason: "Verificare echipament",
        },
        f.session,
      ),
      /Schimbare de status nepermisă/,
    );
  }

  assert.equal(f.events.length, 0);
});

// ============================================================
// TRANZIȚIILE MANUALE ALE STATUSURILOR
// ============================================================

// Definim tranzițiile permise pentru fiecare status.
const manualTransitions = [
  {
    current: "Disponibil",
    expected: ["Defect", "De casat", "Pierdut"],
  },
  {
    current: "Atribuit",
    expected: ["Pierdut"],
  },
  {
    current: "Defect",
    expected: ["Disponibil", "De casat", "Pierdut"],
  },
  {
    current: "În service",
    expected: [],
  },
  {
    current: "De casat",
    expected: ["Disponibil", "Defect", "Pierdut"],
  },
  {
    current: "Casat",
    expected: [],
  },
  {
    // Recuperarea necesită un istoric valid.
    current: "Pierdut",
    expected: [],
  },
];

// Verificăm individual toate tranzițiile permise.
for (const { current, expected } of manualTransitions) {
  test(`Tranziții manuale pentru statusul ${current}`, () => {
    // Echipamentele atribuite trebuie să aibă un responsabil real.
    const equipment = {
      ...(current === "Atribuit" ? personal : item),
      stockStatus: current,
    };

    const result = rules.nextStatuses(equipment);

    assert.deepEqual(Array.from(result), expected);
  });
}

// ============================================================
// PROTECȚIA ECHIPAMENTELOR ATRIBUITE
// ============================================================

test("Echipamentele atribuite permit exclusiv declararea pierderii", () => {
  const result = rules.nextStatuses(personal);

  assert.deepEqual(Array.from(result), ["Pierdut"]);
});

test("Un echipament atribuit nu poate fi declarat defect manual", () => {
  assert.equal(rules.validChange(personal, "Defect", "Nu pornește"), false);
});

test("Un echipament atribuit nu poate fi propus manual pentru casare", () => {
  assert.equal(
    rules.validChange(personal, "De casat", "Echipament uzat"),
    false,
  );
});

test("Un echipament defect aflat la un angajat necesită retur", () => {
  const equipment = {
    ...personal,
    stockStatus: "Defect",
  };

  assert.equal(rules.nextStatuses(equipment).length, 0);
});

test("Un echipament fără gestiune nu permite modificări manuale", () => {
  const equipment = {
    ...item,
    stockroomId: null,
  };

  assert.equal(rules.nextStatuses(equipment).length, 0);
});

// ============================================================
// PROPUNEREA PENTRU CASARE
// ============================================================

test("Permite propunerea pentru casare a unui echipament disponibil", () => {
  assert.ok(
    rules.validChange(item, "De casat", "Echipament depășit tehnologic"),
  );
});

test("Permite propunerea pentru casare a unui echipament defect", () => {
  const equipment = {
    ...item,
    stockStatus: "Defect",
  };

  assert.ok(
    rules.validChange(
      equipment,
      "De casat",
      "Costul reparației este prea mare",
    ),
  );
});

test("Permite revenirea din De casat în Disponibil", () => {
  const equipment = {
    ...item,
    stockStatus: "De casat",
  };

  assert.ok(
    rules.validChange(equipment, "Disponibil", "Echipamentul a fost reparat"),
  );
});

test("Permite revenirea din De casat în Defect", () => {
  const equipment = {
    ...item,
    stockStatus: "De casat",
  };

  assert.ok(
    rules.validChange(
      equipment,
      "Defect",
      "Se va încerca repararea echipamentului",
    ),
  );
});

test("Anularea propunerii de casare necesită justificare", () => {
  const equipment = {
    ...item,
    stockStatus: "De casat",
  };

  assert.equal(rules.validChange(equipment, "Disponibil", ""), false);

  assert.equal(rules.validChange(equipment, "Defect", "   "), false);
});

// ============================================================
// OPERAȚIUNI EXCLUSIV PRIN PROCES-VERBAL
// ============================================================

test("Trimiterea în service nu poate fi realizată manual", () => {
  const equipment = {
    ...item,
    stockStatus: "Defect",
  };

  assert.equal(
    rules.validChange(equipment, "În service", "Trimitere la reparații"),
    false,
  );
});

test("Casarea definitivă nu poate fi realizată manual", () => {
  const equipment = {
    ...item,
    stockStatus: "De casat",
  };

  assert.equal(
    rules.validChange(equipment, "Casat", "Casare definitivă"),
    false,
  );
});

test("Returul din service nu poate fi realizat manual", () => {
  const equipment = {
    ...item,
    stockStatus: "În service",
  };

  assert.equal(
    rules.validChange(equipment, "Disponibil", "Echipament reparat"),
    false,
  );
});

test("Echipamentele casate nu permit nicio tranziție manuală", () => {
  const equipment = {
    ...item,
    stockStatus: "Casat",
  };

  for (const status of types.statuses) {
    assert.equal(rules.validChange(equipment, status, "Test"), false);
  }
});

// ============================================================
// VALIDAREA JUSTIFICĂRILOR
// ============================================================

test("Respinge justificările invalide", () => {
  for (const reason of ["", "   ", null, undefined, 123, {}]) {
    assert.equal(rules.validChange(item, "Defect", reason), false);
  }
});

test("Acceptă justificări de maximum 500 de caractere", () => {
  assert.ok(rules.validChange(item, "Defect", "A".repeat(500)));
});

test("Respinge justificările care depășesc 500 de caractere", () => {
  assert.equal(rules.validChange(item, "Defect", "A".repeat(501)), false);
});

test("Respinge schimbarea către același status", () => {
  assert.equal(rules.validChange(item, "Disponibil", "Test"), false);
});

// ============================================================
// ÎNREGISTRAREA MODIFICĂRILOR ÎN LOGS
// ============================================================

test("Schimbarea statusului generează un singur log", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  assert.equal(f.events.length, 1);
  assert.equal(f.changeLogs.length, 1);
});

test("Istoricul și logurile utilizează același operationId", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  const event = f.events[0].event;
  const log = f.changeLogs[0].log;

  assert.ok(event.operationId);
  assert.ok(log.operationId);

  assert.equal(event.operationId, log.operationId);
});

test("Modificarea înregistrează autorul corect", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  assert.equal(f.events[0].values.updatedBy, actor.id);
  assert.equal(f.events[0].event.actor, actor.id);
  assert.equal(f.changeLogs[0].log.userId, actor.id);
});

test("Logul identifică echipamentul modificat", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  const log = f.changeLogs[0].log;

  assert.equal(log.entityType, "equipment");
  assert.equal(log.entityId, "CIT1");
});

test("Logul păstrează statusul anterior și statusul nou", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  const changes = f.changeLogs[0].log.changes;

  const statusChange = changes.find((change) => change.field === "stockStatus");

  assert.ok(statusChange);
  assert.equal(statusChange.oldValue, "Disponibil");
  assert.equal(statusChange.newValue, "Defect");
});

test("Schimbarea statusului nu modifică notițele și nu generează loguri pentru acestea", async () => {
  const f = fixture({
    notes: "Observație anterioară",
  });

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  const changes = f.changeLogs[0].log.changes;

  // Notițele nu trebuie actualizate automat.
  assert.equal(Object.hasOwn(f.events[0].values, "notes"), false);

  // Motivul trebuie păstrat în istoricul gestiunii.
  assert.equal(f.events[0].event.reason, "Ecran deteriorat");

  // Logul nu trebuie să conțină modificări artificiale.
  assert.equal(
    changes.some((change) => change.field === "notes"),
    false,
  );
});

test("Logul exclude proprietățile interne ale echipamentului", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  const changes = f.changeLogs[0].log.changes;

  const fields = Array.from(changes, (change) => change.field);

  assert.deepEqual(fields.sort(), ["stockStatus"]);
});

// ============================================================
// PROPUNEREA ȘI ANULAREA CASĂRII
// ============================================================

test("Propunerea pentru casare generează un eveniment dedicat", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "De casat",
      reason: "Echipament depășit tehnologic",
    },
    f.session,
  );

  const event = f.events[0].event;

  assert.equal(event.action, "Propunere pentru casare");
  assert.equal(event.from, "Disponibil");
  assert.equal(event.to, "De casat");
  assert.equal(event.reason, "Echipament depășit tehnologic");

  assert.equal(f.changeLogs.length, 1);
});

test("Anularea casării permite revenirea la Disponibil", async () => {
  const f = fixture({
    stockStatus: "De casat",
  });

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Disponibil",
      reason: "Echipamentul a fost reparat",
    },
    f.session,
  );

  const event = f.events[0].event;

  assert.equal(event.action, "Anulare propunere de casare");
  assert.equal(event.from, "De casat");
  assert.equal(event.to, "Disponibil");

  assert.equal(f.changeLogs.length, 1);
});

test("Anularea casării permite revenirea la Defect", async () => {
  const f = fixture({
    stockStatus: "De casat",
  });

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Se va încerca repararea echipamentului",
    },
    f.session,
  );

  const event = f.events[0].event;

  assert.equal(event.action, "Anulare propunere de casare");
  assert.equal(event.from, "De casat");
  assert.equal(event.to, "Defect");

  assert.equal(f.changeLogs.length, 1);
});

// ============================================================
// INTEGRITATEA OPERAȚIUNILOR
// ============================================================

test("Istoricul și logurile utilizează aceeași sesiune MongoDB", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    f.session,
  );

  assert.equal(f.events[0].session, f.session);
  assert.equal(f.changeLogs[0].session, f.session);
});

test("Operațiunile distincte primesc identificatori diferiți", async () => {
  const first = fixture();
  const second = fixture();

  await first.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Ecran deteriorat",
    },
    first.session,
  );

  await second.changeStatus(
    actor,
    "CIT1",
    {
      status: "De casat",
      reason: "Echipament uzat",
    },
    second.session,
  );

  assert.notEqual(
    first.changeLogs[0].log.operationId,
    second.changeLogs[0].log.operationId,
  );
});

test("O tranziție interzisă nu generează istoric sau logs", async () => {
  const f = fixture();

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT1",
      {
        status: "Casat",
        reason: "Casare manuală",
      },
      f.session,
    ),
    /Schimbare de status nepermisă/,
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

test("Lipsa justificării nu generează istoric sau logs", async () => {
  const f = fixture();

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT1",
      {
        status: "Defect",
        reason: "   ",
      },
      f.session,
    ),
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

test("Modificarea unui echipament atribuit nu generează logs", async () => {
  const f = fixture();

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT2",
      {
        status: "Defect",
        reason: "Defecțiune semnalată",
      },
      f.session,
    ),
    /Schimbare de status nepermisă/,
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

// ============================================================
// PROTECȚIA TRANZACȚIILOR
// ============================================================

test("Schimbarea statusului necesită o tranzacție activă", async () => {
  const f = fixture();

  const inactiveSession = {
    inTransaction: () => false,
  };

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT1",
      {
        status: "Defect",
        reason: "Ecran deteriorat",
      },
      inactiveSession,
    ),
    /Schimbarea statusului necesită o tranzacție activă/,
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

test("Schimbarea statusului este refuzată în lipsa sesiunii", async () => {
  const f = fixture();

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT1",
      {
        status: "Defect",
        reason: "Ecran deteriorat",
      },
      undefined,
    ),
    /Schimbarea statusului necesită o tranzacție activă/,
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

// ============================================================
// MODURI DE ALOCARE
// ============================================================

test("Predarea permite alocarea mobilă", () => {
  const equipment = rules.assign("G1", "E1", "P1", "D1", "L1", "mobile");

  assert.equal(equipment.assignmentMode, "mobile");
  assert.equal(equipment.stockStatus, "Atribuit");
  assert.equal(equipment.custodianId, "E1");
  assert.equal(equipment.stockroomId, "G1");
});

test("Predarea permite alocarea fixă", () => {
  const equipment = rules.assign("G1", "E1", "P1", "D1", "L1", "fixed");

  assert.equal(equipment.assignmentMode, "fixed");
  assert.equal(equipment.stockStatus, "Atribuit");
  assert.equal(equipment.custodianId, "E1");
  assert.equal(equipment.projectId, "P1");
  assert.equal(equipment.departmentId, "D1");
  assert.equal(equipment.locationId, "L1");
  assert.equal(equipment.stockroomId, "G1");
});

test("Predarea veche rămâne compatibilă fără mod de alocare", () => {
  const equipment = rules.assign("G1", "E1", "P1", "D1", "L1");

  assert.equal(equipment.assignmentMode, null);
  assert.equal(equipment.stockStatus, "Atribuit");
});

// ============================================================
// INTRAREA ÎN GESTIUNE
// ============================================================

test("Echipamentele disponibile în gestiune nu au mod de alocare", () => {
  const equipment = rules.inStock("G1");

  assert.equal(equipment.assignmentMode, null);
  assert.equal(equipment.stockStatus, "Disponibil");
});

test("Echipamentele defecte în gestiune nu au mod de alocare", () => {
  const equipment = rules.inStock("G1", true);

  assert.equal(equipment.assignmentMode, null);
  assert.equal(equipment.stockStatus, "Defect");
});

test("Recepția ignoră modul de alocare transmis de client", () => {
  const equipment = received(
    {
      ...personal,
      assignmentMode: "mobile",
    },
    { id: "G1", departmentId: "D1" },
    "U1",
    "A1",
  );

  assert.equal(equipment.assignmentMode, null);
  assert.equal(equipment.custodianId, null);
  assert.equal(equipment.stockroomId, "G1");
});

// ============================================================
// RETURUL ECHIPAMENTELOR
// ============================================================

for (const mode of ["mobile", "fixed"]) {
  test(`Returul elimină alocarea ${mode}`, () => {
    const assigned = rules.assign("G1", "E1", "P1", "D1", "L1", mode);

    // Simulăm aplicarea modificărilor rezultate în urma returului.
    const returned = {
      ...assigned,
      ...rules.inStock("G1"),
    };

    assert.equal(returned.assignmentMode, null);
    assert.equal(returned.custodianId, null);
    assert.equal(returned.projectId, null);
    assert.equal(returned.departmentId, null);
    assert.equal(returned.locationId, null);
    assert.equal(returned.stockroomId, "G1");
    assert.equal(returned.stockStatus, "Disponibil");
  });

  test(`Returul cu status Defect elimină alocarea ${mode}`, () => {
    const assigned = rules.assign("G1", "E1", "P1", "D1", "L1", mode);

    const returned = {
      ...assigned,
      ...rules.inStock("G1", true),
    };

    assert.equal(returned.assignmentMode, null);
    assert.equal(returned.custodianId, null);
    assert.equal(returned.stockStatus, "Defect");
    assert.equal(returned.stockroomId, "G1");
  });
}

// ============================================================
// SCHIMBAREA MODULUI DE ALOCARE LA O NOUĂ PREDARE
// ============================================================

test("Un echipament mobil poate fi predat ulterior cu alocare fixă", () => {
  const firstAssignment = rules.assign("G1", "E1", "P1", "D1", "L1", "mobile");

  const returned = {
    ...firstAssignment,
    ...rules.inStock("G1"),
  };

  const secondAssignment = {
    ...returned,
    ...rules.assign("G1", "E2", "P2", "D2", "L2", "fixed"),
  };

  assert.equal(firstAssignment.assignmentMode, "mobile");
  assert.equal(returned.assignmentMode, null);
  assert.equal(secondAssignment.assignmentMode, "fixed");

  assert.equal(secondAssignment.custodianId, "E2");
  assert.equal(secondAssignment.projectId, "P2");
  assert.equal(secondAssignment.locationId, "L2");
});

test("Un echipament fix poate fi predat ulterior cu alocare mobilă", () => {
  const firstAssignment = rules.assign("G1", "E1", "P1", "D1", "L1", "fixed");

  const returned = {
    ...firstAssignment,
    ...rules.inStock("G1"),
  };

  const secondAssignment = {
    ...returned,
    ...rules.assign("G1", "E2", "P2", "D2", "L2", "mobile"),
  };

  assert.equal(firstAssignment.assignmentMode, "fixed");
  assert.equal(returned.assignmentMode, null);
  assert.equal(secondAssignment.assignmentMode, "mobile");
});

// ============================================================
// PROTECȚIA MODULUI DE ALOCARE
// ============================================================

test("Editarea tehnică nu permite modificarea alocării", () => {
  const result = technicalFields({
    model: "Model actualizat",
    assignmentMode: "fixed",
  });

  assert.equal(result.model, "Model actualizat");
  assert.equal(Object.hasOwn(result, "assignmentMode"), false);
});

test("Editarea tehnică nu permite eliminarea alocării", () => {
  const result = technicalFields({
    assignmentMode: null,
  });

  assert.equal(Object.hasOwn(result, "assignmentMode"), false);
});

// ============================================================
// MONITORIZAREA MODULUI DE ALOCARE ÎN LOGS
// ============================================================

test("Modul de alocare este inclus în proprietățile monitorizate", () => {
  const { EQUIPMENT_TRACKED_FIELDS } = load(
    "src/features/equipment/constants/equipmentTrackedFields",
  );

  assert.ok(EQUIPMENT_TRACKED_FIELDS.includes("assignmentMode"));
});

test("Detectează schimbarea alocării din mobilă în fixă", () => {
  const { getFieldChanges } = load(
    "src/features/logs/server/utils/getFieldChanges",
  );

  const { EQUIPMENT_TRACKED_FIELDS } = load(
    "src/features/equipment/constants/equipmentTrackedFields",
  );

  const changes = getFieldChanges(
    { assignmentMode: "mobile" },
    { assignmentMode: "fixed" },
    EQUIPMENT_TRACKED_FIELDS,
  );

  assert.equal(changes.length, 1);
  assert.equal(changes[0].field, "assignmentMode");
  assert.equal(changes[0].oldValue, "mobile");
  assert.equal(changes[0].newValue, "fixed");
});

test("Detectează eliminarea alocării la retur", () => {
  const { getFieldChanges } = load(
    "src/features/logs/server/utils/getFieldChanges",
  );

  const { EQUIPMENT_TRACKED_FIELDS } = load(
    "src/features/equipment/constants/equipmentTrackedFields",
  );

  const changes = getFieldChanges(
    { assignmentMode: "mobile" },
    { assignmentMode: null },
    EQUIPMENT_TRACKED_FIELDS,
  );

  assert.equal(changes.length, 1);
  assert.equal(changes[0].field, "assignmentMode");
  assert.equal(changes[0].oldValue, "mobile");
  assert.equal(changes[0].newValue, null);
});

test("Nu generează modificări pentru o alocare identică", () => {
  const { getFieldChanges } = load(
    "src/features/logs/server/utils/getFieldChanges",
  );

  const { EQUIPMENT_TRACKED_FIELDS } = load(
    "src/features/equipment/constants/equipmentTrackedFields",
  );

  const changes = getFieldChanges(
    { assignmentMode: "fixed" },
    { assignmentMode: "fixed" },
    EQUIPMENT_TRACKED_FIELDS,
  );

  assert.equal(changes.length, 0);
});

// ============================================================
// DECLARAREA PIERDERII
// ============================================================

test("Un echipament disponibil poate fi declarat pierdut", () => {
  assert.equal(
    rules.validChange(item, "Pierdut", "Lipsă la inventariere"),
    true,
  );
});

test("Un echipament atribuit poate fi declarat pierdut", () => {
  assert.equal(
    rules.validChange(personal, "Pierdut", "Pierdut în deplasare"),
    true,
  );
});

test("Declararea pierderii necesită o justificare", () => {
  assert.equal(rules.validChange(item, "Pierdut", ""), false);
  assert.equal(rules.validChange(item, "Pierdut", "   "), false);
});

test("Un echipament casat nu poate fi declarat pierdut", () => {
  const equipment = {
    ...item,
    stockStatus: "Casat",
  };

  assert.equal(
    rules.validChange(equipment, "Pierdut", "Lipsă la inventar"),
    false,
  );
});

test("Un echipament în service nu poate fi declarat pierdut manual", () => {
  const equipment = {
    ...item,
    stockStatus: "În service",
  };

  assert.equal(
    rules.validChange(equipment, "Pierdut", "Lipsă la inventar"),
    false,
  );
});

// ============================================================
// RECUPERAREA ECHIPAMENTELOR PIERDUTE
// ============================================================

// Simulăm declararea pierderii unui echipament.
function createLostEquipment(equipment, previousStatus) {
  return {
    ...equipment,
    stockStatus: "Pierdut",
    stockHistory: [
      {
        action: "Declarare pierdere",
        from: previousStatus,
        to: "Pierdut",
      },
    ],
  };
}

// Verificăm restaurarea fiecărui status acceptat.
const recoveryStatuses = ["Disponibil", "Atribuit", "Defect", "De casat"];

for (const previousStatus of recoveryStatuses) {
  test(`Recuperarea restaurează statusul ${previousStatus}`, () => {
    const equipment = createLostEquipment(
      previousStatus === "Atribuit" ? personal : item,
      previousStatus,
    );

    assert.deepEqual(Array.from(rules.nextStatuses(equipment)), [
      previousStatus,
    ]);

    assert.equal(
      rules.validChange(equipment, previousStatus, "Echipament recuperat"),
      true,
    );
  });
}

test("Recuperarea necesită o justificare", () => {
  const equipment = createLostEquipment(item, "Disponibil");

  assert.equal(rules.validChange(equipment, "Disponibil", "   "), false);
});

test("Recuperarea nu permite alegerea altui status", () => {
  const equipment = createLostEquipment(personal, "Atribuit");

  assert.equal(rules.validChange(equipment, "Disponibil", "Recuperat"), false);

  assert.equal(rules.validChange(equipment, "Defect", "Recuperat"), false);
});

// ============================================================
// INTEGRITATEA ISTORICULUI ȘI A CUSTODIEI
// ============================================================

test("Recuperarea este blocată în lipsa istoricului", () => {
  const equipment = {
    ...item,
    stockStatus: "Pierdut",
    stockHistory: [],
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

test("Recuperarea este blocată dacă statusul anterior lipsește", () => {
  const equipment = createLostEquipment(item, undefined);

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

test("Recuperarea este blocată pentru un status anterior invalid", () => {
  const equipment = createLostEquipment(item, "Casat");

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

test("Recuperarea ca Atribuit necesită un responsabil real", () => {
  const equipment = {
    ...createLostEquipment(personal, "Atribuit"),
    custodianId: null,
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

test("Recuperarea în gestiune necesită o gestiune existentă", () => {
  const equipment = {
    ...createLostEquipment(item, "Disponibil"),
    stockroomId: null,
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

test("Recuperarea permite păstrarea gestiunii și a responsabilului", () => {
  const equipment = {
    ...createLostEquipment(personal, "Atribuit"),
    stockroomId: "G1",
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), ["Atribuit"]);
});

test("Returul este blocat când echipamentul nu are gestiune", () => {
  const equipment = {
    ...personal,
    stockroomId: null,
  };

  assert.equal(rules.canMove(equipment, true, "G1", "E1", "P1"), false);
});

test("Recuperarea utilizează cea mai recentă declarare a pierderii", () => {
  const equipment = {
    ...item,
    stockStatus: "Pierdut",
    stockHistory: [
      {
        action: "Declarare pierdere",
        from: "Disponibil",
        to: "Pierdut",
      },
      {
        action: "Recuperare echipament",
        from: "Pierdut",
        to: "Disponibil",
      },
      {
        action: "Schimbare status",
        from: "Disponibil",
        to: "Defect",
      },
      {
        action: "Declarare pierdere",
        from: "Defect",
        to: "Pierdut",
      },
    ],
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), ["Defect"]);
});

test("O pierdere deja recuperată nu poate fi reutilizată", () => {
  const equipment = {
    ...item,
    stockStatus: "Pierdut",
    stockHistory: [
      {
        action: "Declarare pierdere",
        from: "Disponibil",
        to: "Pierdut",
      },
      {
        action: "Recuperare echipament",
        from: "Pierdut",
        to: "Disponibil",
      },
    ],
  };

  assert.deepEqual(Array.from(rules.nextStatuses(equipment)), []);
});

// ============================================================
// SERVICIUL DE DECLARARE A PIERDERII
// ============================================================

test("Declararea pierderii păstrează gestiunea și înregistrează istoricul", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Pierdut",
      reason: "Lipsă la inventariere",
    },
    f.session,
  );

  assert.equal(f.events.length, 1);

  const { values, event, session } = f.events[0];

  // Verificăm proprietățile actualizate.
  assert.equal(values.stockStatus, "Pierdut");
  assert.equal(values.updatedBy, actor.id);

  // Gestiunea și notițele trebuie păstrate.
  assert.equal(Object.hasOwn(values, "stockroomId"), false);
  assert.equal(Object.hasOwn(values, "notes"), false);

  // Verificăm istoricul operațional.
  assert.equal(event.action, "Declarare pierdere");
  assert.equal(event.from, "Disponibil");
  assert.equal(event.to, "Pierdut");
  assert.equal(event.reason, "Lipsă la inventariere");
  assert.equal(event.actor, actor.id);
  assert.equal(event.stockroomId, "G1");

  assert.equal(session, f.session);
});

test("Declararea pierderii păstrează responsabilul și proiectul", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT2",
    {
      status: "Pierdut",
      reason: "Echipament pierdut în deplasare",
    },
    f.session,
  );

  const { values, event } = f.events[0];

  assert.equal(values.stockStatus, "Pierdut");

  // Pierderea nu modifică relațiile echipamentului.
  const protectedFields = [
    "custodianId",
    "projectId",
    "departmentId",
    "locationId",
    "stockroomId",
    "assignmentMode",
    "notes",
  ];

  for (const field of protectedFields) {
    assert.equal(Object.hasOwn(values, field), false);
  }

  // Istoricul păstrează contextul pierderii.
  assert.equal(event.action, "Declarare pierdere");
  assert.equal(event.from, "Atribuit");
  assert.equal(event.to, "Pierdut");
  assert.equal(event.employee, "E1");
  assert.equal(event.project, "P1");
  assert.equal(event.stockroomId, "G1");
});

test("Declararea pierderii înregistrează exclusiv modificarea statusului", async () => {
  const f = fixture();

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Pierdut",
      reason: "Lipsă la inventar",
    },
    f.session,
  );

  assert.equal(f.changeLogs.length, 1);

  const { log, session } = f.changeLogs[0];

  assert.equal(log.entityType, "equipment");
  assert.equal(log.entityId, "CIT1");
  assert.equal(log.userId, actor.id);

  // Verificăm că există o singură proprietate modificată.
  assert.equal(log.changes.length, 1);
  assert.equal(log.changes[0].field, "stockStatus");
  assert.equal(log.changes[0].oldValue, "Disponibil");
  assert.equal(log.changes[0].newValue, "Pierdut");

  // Istoricul și logul aparțin aceleiași operațiuni.
  assert.ok(log.operationId);
  assert.equal(log.operationId, f.events[0].event.operationId);

  // Ambele înregistrări utilizează aceeași sesiune.
  assert.equal(session, f.session);
});

// ============================================================
// SERVICIUL DE RECUPERARE
// ============================================================

test("Recuperarea restaurează statusul și înregistrează evenimentul corect", async () => {
  const f = fixture(createLostEquipment(item, "Defect"));

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Echipament găsit la inventariere",
    },
    f.session,
  );

  assert.equal(f.events.length, 1);

  const { values, event } = f.events[0];

  assert.equal(values.stockStatus, "Defect");

  assert.equal(event.action, "Recuperare echipament");
  assert.equal(event.from, "Pierdut");
  assert.equal(event.to, "Defect");
  assert.equal(event.stockroomId, "G1");

  assert.equal(Object.hasOwn(values, "notes"), false);
  assert.equal(Object.hasOwn(values, "stockroomId"), false);

  // Verificăm modificarea înregistrată în log.
  assert.equal(f.changeLogs.length, 1);

  const { log } = f.changeLogs[0];

  assert.equal(log.changes.length, 1);
  assert.equal(log.changes[0].field, "stockStatus");
  assert.equal(log.changes[0].oldValue, "Pierdut");
  assert.equal(log.changes[0].newValue, "Defect");
  assert.equal(log.operationId, event.operationId);
});

test("Un gestionar nu poate declara pierdut un echipament din altă gestiune", async () => {
  const f = fixture();

  await assert.rejects(
    f.changeStatus(
      { ...actor, id: "U2" },
      "CIT1",
      {
        status: "Pierdut",
        reason: "Lipsă la inventar",
      },
      f.session,
    ),
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

test("Recuperarea cu un status diferit este respinsă fără înregistrări", async () => {
  const f = fixture(createLostEquipment(item, "Defect"));

  await assert.rejects(
    f.changeStatus(
      actor,
      "CIT1",
      {
        status: "Disponibil",
        reason: "Echipament recuperat",
      },
      f.session,
    ),
  );

  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

// ============================================================
// PROPRIETATEA PATRIMONIALĂ LA RECEPȚIE
// ============================================================

test("Recepția stabilește proprietarul din gestiunea autorizată", () => {
  const equipment = received(
    { ...item },
    { id: "G1", departmentId: "D1" },
    "U1",
    "A1",
  );

  assert.equal(equipment.ownerDepartmentId, "D1");
  assert.equal(equipment.departmentId, null);
  assert.equal(equipment.stockroomId, "G1");
});

test("Recepția ignoră proprietarul transmis de client", () => {
  const equipment = received(
    {
      ...item,
      ownerDepartmentId: "D999",
    },
    { id: "G1", departmentId: "D1" },
    "U1",
    "A1",
  );

  assert.equal(equipment.ownerDepartmentId, "D1");
});

test("Recepția memorează proprietarul în istoricul operațional", () => {
  const equipment = received(
    { ...item },
    { id: "G1", departmentId: "D1" },
    "U1",
    "A1",
  );

  const event = equipment.stockHistory[0];

  assert.equal(event.action, "Recepție");
  assert.equal(event.ownerDepartmentId, "D1");
  assert.equal(event.stockroomId, "G1");
  assert.equal(event.documentId, "A1");
});

test("Recepția respinge gestiunile fără departament", () => {
  assert.throws(
    () => received({ ...item }, { id: "G1", departmentId: "" }, "U1", "A1"),
    /Gestiunea selectată nu are un departament asociat/,
  );
});

test("Recepția păstrează același proprietar normalizat în echipament și istoric", () => {
  const equipment = received(
    { ...item },
    { id: "G1", departmentId: "  D1  " },
    "U1",
    "A1",
  );

  assert.equal(equipment.ownerDepartmentId, "D1");

  assert.equal(
    equipment.stockHistory[0].ownerDepartmentId,
    equipment.ownerDepartmentId,
  );
});

// ============================================================
// PROPRIETATEA PATRIMONIALĂ LA PRELUAREA INDIVIDUALĂ
// ============================================================

// Simulăm un echipament istoric neclasificat.
function createUnclassifiedFixture(ownerDepartmentId = null) {
  return fixture({
    stockStatus: undefined,
    stockroomId: null,
    custodianId: null,
    projectId: null,
    departmentId: null,
    locationId: null,
    assignmentMode: null,
    ownerDepartmentId,
  });
}

test("Preluarea individuală stabilește departamentul proprietar", async () => {
  const f = createUnclassifiedFixture();

  await f.changeStatus(
    { role: "admin", id: "A" },
    "CIT1",
    {
      status: "Disponibil",
      stockroomId: "G1",
      reason: "Preluare inițială",
    },
    f.session,
  );

  const { values, event } = f.events[0];

  assert.equal(values.ownerDepartmentId, "D1");
  assert.equal(values.departmentId, null);
  assert.equal(values.stockroomId, "G1");

  assert.equal(event.ownerDepartmentId, "D1");
  assert.equal(event.stockroomId, "G1");
  assert.equal(event.action, "Preluare în gestiune");
});

test("Preluarea individuală înregistrează proprietarul în loguri", async () => {
  const f = createUnclassifiedFixture();

  await f.changeStatus(
    { role: "admin", id: "A" },
    "CIT1",
    {
      status: "Disponibil",
      stockroomId: "G1",
      reason: "Preluare inițială",
    },
    f.session,
  );

  assert.equal(f.changeLogs.length, 1);

  const { log } = f.changeLogs[0];

  const ownerChange = log.changes.find(
    (change) => change.field === "ownerDepartmentId",
  );

  assert.ok(ownerChange);
  assert.equal(ownerChange.oldValue, null);
  assert.equal(ownerChange.newValue, "D1");

  // Istoricul și logul aparțin aceleiași operațiuni.
  assert.equal(log.operationId, f.events[0].event.operationId);
});

test("Preluarea păstrează proprietarul existent din același departament", async () => {
  const f = createUnclassifiedFixture("D1");

  await f.changeStatus(
    { role: "admin", id: "A" },
    "CIT1",
    {
      status: "Disponibil",
      stockroomId: "G1",
      reason: "Preluare în gestiune",
    },
    f.session,
  );

  assert.equal(f.events[0].values.ownerDepartmentId, "D1");

  // Nu generăm modificări redundante pentru proprietar.
  const ownerChange = f.changeLogs[0].log.changes.find(
    (change) => change.field === "ownerDepartmentId",
  );

  assert.equal(ownerChange, undefined);
});

test("Preluarea într-un alt departament necesită transfer patrimonial", async () => {
  const f = createUnclassifiedFixture("D2");

  await assert.rejects(
    f.changeStatus(
      { role: "admin", id: "A" },
      "CIT1",
      {
        status: "Disponibil",
        stockroomId: "G1",
        reason: "Preluare în gestiune",
      },
      f.session,
    ),
    /transfer patrimonial/,
  );

  // Operațiunea respinsă nu produce modificări.
  assert.equal(f.events.length, 0);
  assert.equal(f.changeLogs.length, 0);
});

test("Schimbarea statusului păstrează departamentul proprietar", async () => {
  const f = fixture({
    ownerDepartmentId: "D1",
  });

  await f.changeStatus(
    actor,
    "CIT1",
    {
      status: "Defect",
      reason: "Defecțiune constatată la verificare",
    },
    f.session,
  );

  const { values, event } = f.events[0];

  // Proprietarul nu trebuie rescris la schimbarea statusului.
  assert.equal(Object.hasOwn(values, "ownerDepartmentId"), false);

  // Istoricul păstrează contextul patrimonial.
  assert.equal(event.ownerDepartmentId, "D1");

  // Logul nu trebuie să conțină o modificare a proprietarului.
  const ownerChange = f.changeLogs[0].log.changes.find(
    (change) => change.field === "ownerDepartmentId",
  );

  assert.equal(ownerChange, undefined);
});

test("Predarea păstrează proprietarul când echipamentul este alocat altui departament", async () => {
  const f = fixture({ ownerDepartmentId: "D2" });

  await f.move(
    actor,
    {
      ...doc,
      id: "P1",
      eqList: ["CIT1"],
      recipientPersonId: "E1",
      departmentId: "D1",
      locationId: "L1",
    },
    false,
    f.session,
  );

  const { values, event } = f.events[0];

  // Proprietarul echipamentului rămâne neschimbat.
  assert.equal(Object.hasOwn(values, "ownerDepartmentId"), false);

  // Departamentul beneficiar poate fi diferit de proprietar.
  assert.equal(values.departmentId, "D1");
  assert.equal(event.departmentId, "D1");
  assert.equal(event.ownerDepartmentId, "D2");
  assert.equal(event.action, "Predare");
});

test("Returul păstrează proprietarul echipamentului în istoric", async () => {
  const f = fixture({
    ...personal,
    id: "CIT1",
    ownerDepartmentId: "D2",
  });

  await f.move(
    actor,
    {
      ...doc,
      eqList: ["CIT1"],
    },
    true,
    f.session,
  );

  const { values, event } = f.events[0];

  // Returul elimină alocarea operațională și păstrează proprietarul.
  assert.equal(Object.hasOwn(values, "ownerDepartmentId"), false);
  assert.equal(values.departmentId, null);
  assert.equal(values.stockroomId, "G1");
  assert.equal(event.ownerDepartmentId, "D2");
  assert.equal(event.action, "Retur");
});

test("Returul unui echipament vechi nu inventează un proprietar", async () => {
  const f = fixture();

  await f.move(actor, doc, true, f.session);

  const { values, event } = f.events[0];

  // Echipamentele nemigrate își păstrează proprietarul nespecificat.
  assert.equal(Object.hasOwn(values, "ownerDepartmentId"), false);
  assert.equal(event.ownerDepartmentId, undefined);
});
