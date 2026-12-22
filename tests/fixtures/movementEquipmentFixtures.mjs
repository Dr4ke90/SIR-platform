import {
  createEmployee,
  createProject,
  createDepartment,
  createLocation,
  createStockroom,
} from "./movementParticipantFixtures.mjs";

// ============================================================
// ECHIPAMENTE DE BAZĂ
// ============================================================

// Generăm un echipament IT disponibil în gestiune.
export function createEquipment(overrides = {}) {
  const stockroom = createStockroom();

  return {
    id: "CIT0001",
    type: "Laptop",
    category: "Sisteme-it",
    model: "Laptop Test",
    series: "SER-CIT-0001",
    config: "16 GB RAM, 512 GB SSD",

    // Echipamentul se află în gestiune.
    stockroomId: stockroom.id,
    originRoomId: stockroom.id,

    // Echipamentul nu este atribuit unui angajat.
    custodianId: null,
    projectId: null,
    departmentId: null,
    locationId: null,

    stockStatus: "Disponibil",
    notes: "",

    ...overrides,
  };
}

// Generăm o tabletă cu informațiile tehnice specifice.
export function createTablet(overrides = {}) {
  return createEquipment({
    id: "CTB0001",
    type: "Tableta",
    category: "Tablete",
    model: "Tabletă Test",
    series: "SER-CTB-0001",
    config: "128 GB, 5G",
    imei: "IMEI-TABLET-TEST",
    simNo: "SIM-TABLET-TEST",
    simSn: "SER-SIM-TABLET-TEST",

    ...overrides,
  });
}

// Generăm un telefon cu informațiile tehnice specifice.
export function createPhone(overrides = {}) {
  return createEquipment({
    id: "CTM0001",
    type: "Telefon",
    category: "Telefoane",
    model: "Telefon Test",
    series: "SER-CTM-0001",
    config: "256 GB, 5G",
    imei: "IMEI-PHONE-TEST",
    simNo: "SIM-PHONE-TEST",
    simSn: "SER-SIM-PHONE-TEST",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE AFLATE ÎN CUSTODIE
// ============================================================

// Generăm un echipament atribuit unui angajat.
export function createAssignedEquipment(overrides = {}) {
  const employee = createEmployee();
  const project = createProject();
  const department = createDepartment();
  const location = createLocation();
  const stockroom = createStockroom();

  return createEquipment({
    id: "CIT0002",
    series: "SER-CIT-0002",

    // Echipamentul a ieșit din gestiune.
    stockroomId: null,

    // Păstrăm gestiunea din care a fost predat.
    originRoomId: stockroom.id,

    // Informațiile atribuirii curente.
    custodianId: employee.id,
    projectId: project.id,
    departmentId: department.id,
    locationId: location.id,

    stockStatus: "Atribuit",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE DEFECTE
// ============================================================

// Generăm un echipament defect aflat în gestiune.
export function createDefectiveEquipment(overrides = {}) {
  return createEquipment({
    id: "CIT0003",
    series: "SER-CIT-0003",
    stockStatus: "Defect",
    notes: "Ecran deteriorat.",

    ...overrides,
  });
}

// Generăm un echipament defect aflat încă în custodia
// unui angajat, înainte de efectuarea returului.
export function createAssignedDefectiveEquipment(overrides = {}) {
  return createAssignedEquipment({
    id: "CIT0004",
    series: "SER-CIT-0004",
    stockStatus: "Defect",
    notes: "Echipamentul nu mai pornește.",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE ÎN SERVICE
// ============================================================

// Generăm un echipament aflat în service.
export function createServiceEquipment(overrides = {}) {
  return createEquipment({
    id: "CIT0005",
    series: "SER-CIT-0005",
    stockStatus: "În service",
    notes: "Trimis pentru diagnosticare.",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE CASATE
// ============================================================

// Generăm un echipament casat.
export function createScrappedEquipment(overrides = {}) {
  return createEquipment({
    id: "CIT0006",
    series: "SER-CIT-0006",
    stockStatus: "Casat",
    notes: "Echipament imposibil de reparat.",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE ISTORICE
// ============================================================

// Generăm un echipament vechi, fără status operațional
// și fără o gestiune atribuită.
export function createUnclassifiedEquipment(overrides = {}) {
  const equipment = createEquipment({
    id: "CIT0007",
    series: "SER-CIT-0007",
  });

  // Simulăm absența câmpurilor din documentele istorice.
  delete equipment.stockStatus;
  delete equipment.stockroomId;
  delete equipment.originRoomId;

  return {
    ...equipment,
    ...overrides,
  };
}

// Generăm un echipament vechi atribuit unui angajat,
// înainte de implementarea sistemului de gestiuni.
export function createLegacyAssignedEquipment(overrides = {}) {
  const equipment = createAssignedEquipment({
    id: "CIT0008",
    series: "SER-CIT-0008",
  });

  delete equipment.stockStatus;
  delete equipment.originRoomId;

  return {
    ...equipment,
    ...overrides,
  };
}

// ============================================================
// ECHIPAMENTE PENTRU PROCESE-VERBALE
// ============================================================

// Generăm un articol în formatul primit prin API.
export function createMovementInputItem(overrides = {}) {
  return {
    equipmentId: "CIT0001",
    condition: "Bun",
    notes: "",

    ...overrides,
  };
}

// Generăm un articol pentru un proces-verbal de retur.
export function createReturnInputItem(overrides = {}) {
  return createMovementInputItem({
    equipmentId: "CIT0002",
    returnStatus: "Disponibil",

    ...overrides,
  });
}

// ============================================================
// MODURI DE ALOCARE
// ============================================================

// Generăm un echipament cu alocare mobilă.
export function createMobileAssignedEquipment(overrides = {}) {
  return createAssignedEquipment({
    id: "CIT0009",
    series: "SER-CIT-0009",
    assignmentMode: "mobile",

    ...overrides,
  });
}

// Generăm un echipament cu alocare fixă.
export function createFixedAssignedEquipment(overrides = {}) {
  return createAssignedEquipment({
    id: "CIT0010",
    type: "Desktop",
    model: "Desktop Test",
    series: "SER-CIT-0010",
    assignmentMode: "fixed",

    ...overrides,
  });
}

// ============================================================
// ECHIPAMENTE PROPUSE PENTRU CASARE
// ============================================================

// Generăm un echipament propus pentru casare.
export function createPendingDisposalEquipment(overrides = {}) {
  return createEquipment({
    id: "CIT0011",
    series: "SER-CIT-0011",
    stockStatus: "De casat",
    notes: "Costul reparației depășește valoarea echipamentului.",

    ...overrides,
  });
}

// ============================================================
// SET COMPLET DE ECHIPAMENTE
// ============================================================

// Generăm o colecție de echipamente pentru scenarii
// care implică mai multe categorii și statusuri.
export function createEquipmentFixtures() {
  return [
    createEquipment(),
    createTablet(),
    createPhone(),
    createAssignedEquipment(),
    createDefectiveEquipment(),
    createAssignedDefectiveEquipment(),
    createServiceEquipment(),
    createScrappedEquipment(),
    createUnclassifiedEquipment(),
    createLegacyAssignedEquipment(),
  ];
}
