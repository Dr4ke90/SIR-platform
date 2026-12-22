// ============================================================
// ANGAJAȚI
// ============================================================

// Generăm un angajat activ, asociat unui proiect.
export function createEmployee(overrides = {}) {
  return {
    id: "E0001",
    name: "Angajat Test",
    position: "Inginer",
    email: "employee@example.test",
    telNo: "",
    status: "Activ",
    projects: ["PJ0001"],
    eqList: [],
    createdBy: "U0001",
    ...overrides,
  };
}

// Generăm un angajat inactiv.
export function createInactiveEmployee(overrides = {}) {
  return createEmployee({
    id: "E0002",
    name: "Angajat Inactiv",
    status: "Inactiv",
    ...overrides,
  });
}

// Generăm angajatul desemnat ca gestionar.
export function createManager(overrides = {}) {
  return createEmployee({
    id: "E0003",
    name: "Gestionar Test",
    position: "Administrator IT",
    email: "manager@example.test",
    ...overrides,
  });
}

// Generăm înregistrarea istorică utilizată pentru Rezervă.
export function createLegacyReserve(overrides = {}) {
  return createEmployee({
    id: "E0000",
    name: "Rezervă",
    position: "",
    projects: [],
    ...overrides,
  });
}

// ============================================================
// PROIECTE
// ============================================================

// Generăm un proiect activ.
export function createProject(overrides = {}) {
  return {
    id: "PJ0001",
    name: "Proiect Test",
    address: "Adresă Test",
    owner: "E0001",
    team: ["E0001", "E0003"],
    status: "Activ",
    eqList: [],
    rqList: [],
    createdBy: "U0001",
    ...overrides,
  };
}

// ============================================================
// DEPARTAMENTE
// ============================================================

// Generăm un departament.
export function createDepartment(overrides = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Departament IT",
    ...overrides,
  };
}

// ============================================================
// LOCAȚII
// ============================================================

// Generăm o locație.
export function createLocation(overrides = {}) {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Sediu Test",
    ...overrides,
  };
}

// ============================================================
// UTILIZATORI ȘI DREPTURI DE ACCES
// ============================================================

// Generăm un administrator al aplicației.
export function createAdminActor(overrides = {}) {
  return {
    id: "U0001",
    role: "admin",
    rights: [],
    ...overrides,
  };
}

// Generăm contul autorizat să administreze gestiunea.
export function createManagerActor(overrides = {}) {
  return {
    id: "U0002",
    role: "user",
    rights: [],
    ...overrides,
  };
}

// Generăm un utilizator fără acces la gestiune.
export function createUnauthorizedActor(overrides = {}) {
  return {
    id: "U0003",
    role: "user",
    rights: [],
    ...overrides,
  };
}

// ============================================================
// GESTIUNI
// ============================================================

// Generăm o gestiune cu gestionar, cont autorizat,
// departament și locație asociate.
export function createStockroom(overrides = {}) {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Rezervă IT",
    managerId: "E0003",
    accountId: "U0002",
    departmentId: "11111111-1111-4111-8111-111111111111",
    locationId: "22222222-2222-4222-8222-222222222222",
    history: [],
    ...overrides,
  };
}

// ============================================================
// SESIUNI MONGODB
// ============================================================

// Simulăm o sesiune MongoDB cu tranzacție activă.
export function createActiveSession() {
  return {
    inTransaction: () => true,
  };
}

// Simulăm o sesiune MongoDB fără tranzacție activă.
export function createInactiveSession() {
  return {
    inTransaction: () => false,
  };
}

// ============================================================
// SET COMPLET DE PARTICIPANȚI
// ============================================================

// Generăm toate entitățile necesare unui scenariu valid.
// Fiecare apel creează obiecte noi și independente.
export function createParticipantFixtures(overrides = {}) {
  return {
    employees: [createEmployee(), createInactiveEmployee(), createManager()],

    projects: [createProject()],

    departments: [createDepartment()],

    locations: [createLocation()],

    stockrooms: [createStockroom()],

    ...overrides,
  };
}
