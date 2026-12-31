import { randomUUID } from "node:crypto";

// Generăm un angajat fictiv împreună cu informațiile istorice.
export function createEmployeeParty(overrides = {}) {
  return {
    kind: "employee",
    employeeId: "E00001",
    projectId: "PR001",
    departmentId: "D001",
    locationId: "L001",

    snapshot: {
      employeeName: "Angajat Test A",
      employeePosition: "Inginer",
      projectName: "Proiect Test A",
      departmentName: "Tehnic",
      locationName: "Sediu Test A",
    },

    ...overrides,
  };
}

// Generăm o gestiune fictivă împreună cu gestionarul acesteia.
export function createStockroomParty(overrides = {}) {
  return {
    kind: "stockroom",
    stockroomId: "G001",
    managerId: "E00010",
    departmentId: "D002",
    locationId: "L002",

    snapshot: {
      stockroomName: "Rezervă IT",
      managerName: "Gestionar Test A",
      managerPosition: "Administrator IT",
      departmentName: "IT",
      locationName: "Depozit Test A",
    },

    ...overrides,
  };
}

// Generăm un echipament fictiv pentru procesul-verbal.
export function createMovementItem(overrides = {}) {
  return {
    equipmentId: "CIT00001",
    condition: "Bună",
    notes: "Echipament de test",

    snapshot: {
      type: "Laptop",
      category: "Sisteme",
      model: "Model Test",
      series: "TEST123456",
      config: "16 GB RAM / 512 GB SSD",
    },

    ...overrides,
  };
}

// Generăm proprietățile comune proceselor-verbale.
function createMovementBase() {
  return {
    date: new Date("2026-01-15T10:00:00.000Z"),
    operationId: randomUUID(),
    createdBy: "U00001",
    createdByName: "Operator Test",
    notes: "Proces-verbal de test",
  };
}

// Generăm un proces-verbal de predare.
export function createHandover(overrides = {}) {
  return {
    ...createMovementBase(),

    id: "P0001",
    type: "handover",

    source: createEmployeeParty({
      employeeId: "E00010",
      projectId: null,
      departmentId: null,
      locationId: null,
      snapshot: {
        employeeName: "Gestionar Test",
        employeePosition: "Gestionar",
        projectName: null,
        departmentName: null,
        locationName: null,
      },
    }),
    destination: createEmployeeParty(),

    // Fiecare articol predat necesită un mod de alocare.
    items: [
      createMovementItem({
        assignmentMode: "mobile",
      }),
    ],

    ...overrides,
  };
}

// Generăm un proces-verbal de retur.
export function createReturn(overrides = {}) {
  return {
    ...createMovementBase(),

    id: "R0001",
    type: "return",

    source: createEmployeeParty(),
    // Persoana care recepționează echipamentele returnate.
    destination: createEmployeeParty({
      employeeId: "E00010",
      projectId: null,
      departmentId: null,
      locationId: null,
      snapshot: {
        employeeName: "Gestionar Test",
        employeePosition: "Gestionar",
        projectName: null,
        departmentName: null,
        locationName: null,
      },
    }),

    items: [
      createMovementItem({
        returnStatus: "Disponibil",
      }),
    ],

    ...overrides,
  };
}

// Generăm un transfer între angajați.
export function createEmployeeTransfer(overrides = {}) {
  const destination = createEmployeeParty();

  destination.employeeId = "E00002";
  destination.snapshot.employeeName = "Angajat Test B";

  return {
    ...createMovementBase(),

    id: "TA0001",
    type: "employeeTransfer",

    source: createEmployeeParty(),
    destination,

    items: [createMovementItem()],

    ...overrides,
  };
}

// Generăm un transfer între gestiuni.
export function createStockroomTransfer(overrides = {}) {
  const destination = createStockroomParty();

  destination.stockroomId = "G002";
  destination.managerId = "E00011";
  destination.locationId = "L003";

  destination.snapshot.stockroomName = "Rezervă Tehnic";
  destination.snapshot.managerName = "Gestionar Test B";
  destination.snapshot.locationName = "Depozit Test B";

  return {
    ...createMovementBase(),

    id: "TG0001",
    type: "stockroomTransfer",

    source: createStockroomParty(),
    destination,

    items: [createMovementItem()],

    ...overrides,
  };
}

// Generăm un transfer între locații,
// păstrând responsabilul, proiectul și departamentul.
export function createLocationTransfer(overrides = {}) {
  const destination = createEmployeeParty();

  destination.locationId = "L002";
  destination.snapshot.locationName = "Sediu Test B";

  return {
    ...createMovementBase(),

    id: "TL0001",
    type: "locationTransfer",

    source: createEmployeeParty(),
    destination,

    items: [createMovementItem()],

    ...overrides,
  };
}

// Generăm un transfer între proiecte,
// păstrând responsabilul, departamentul și locația.
export function createProjectTransfer(overrides = {}) {
  const destination = createEmployeeParty();

  destination.projectId = "PR002";
  destination.snapshot.projectName = "Proiect Test B";

  return {
    ...createMovementBase(),

    id: "TP0001",
    type: "projectTransfer",

    source: createEmployeeParty(),
    destination,

    items: [createMovementItem()],

    ...overrides,
  };
}

// Generăm un articol cu alocare fixă înainte și după operațiune.
export function createResponsibilityTransferItem(overrides = {}) {
  const item = createMovementItem();

  return {
    ...item,

    assignmentMode: "fixed",

    snapshot: {
      ...item.snapshot,
      type: "Desktop",
      assignmentMode: "fixed",
    },

    ...overrides,
  };
}

// Generăm un proces-verbal de schimbare a responsabilului.
// Proiectul, departamentul și locația rămân neschimbate.
export function createResponsibilityTransfer(overrides = {}) {
  const source = createEmployeeParty();

  const destination = createEmployeeParty({
    employeeId: "E00002",

    snapshot: {
      ...source.snapshot,
      employeeName: "Angajat Test B",
    },
  });

  return {
    ...createMovementBase(),

    id: "SR0001",
    type: "responsibilityTransfer",

    source,
    destination,

    items: [createResponsibilityTransferItem()],

    ...overrides,
  };
}
