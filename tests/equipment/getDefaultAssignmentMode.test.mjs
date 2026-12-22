import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// ============================================================
// DEPENDENȚE REALE
// ============================================================

const categories = loadModule(
  "src/features/equipment/constants/equipmentCategorys.ts",
);

const { EQUIPMENT_TYPES } = loadModule(
  "src/features/equipment/constants/equipmentTypes.ts",
  {
    "@/features/equipment/constants/equipmentCategorys": categories,
  },
);

const defaults = loadModule(
  "src/features/equipment/constants/assignmentModeDefaults.ts",
);

const { ASSIGNMENT_MODE_DEFAULTS } = defaults;

const { getDefaultAssignmentMode } = loadModule(
  "src/features/equipment/utils/getDefaultAssignmentMode.ts",
  {
    "@/features/equipment/constants/assignmentModeDefaults": defaults,
  },
);

// ============================================================
// ALOCARE MOBILĂ
// ============================================================

const mobileTypes = [
  "Laptop",
  "Telefon",
  "Tableta",
  "Mouse",
  "Tastatura",
  "WebCam",
  "Kit Mouse+Tast",
  "Mouse Pad",
  "Suflanta",
  "Adaptor HDMI",
  "Cablu Alimentare",
  "Cablu VGA",
  "Hub USB",
  "Stick USB",
  "Antena Wi-Fi",
  "Geanta Laptop",
  "HDD Extern",
];

for (const type of mobileTypes) {
  test(`${type} are implicit alocare mobilă`, () => {
    assert.equal(getDefaultAssignmentMode(type), "mobile");
  });
}

// ============================================================
// ALOCARE FIXĂ
// ============================================================

const fixedTypes = [
  "Desktop",
  "Server",
  "Multifunctionala",
  "Monitor",
  "Router",
  "Switch",
  "Firewall",
  "Access Point",
  "Modem",
  "Suport Monitor",
  "UPS",
  "Processor",
  "Memorie RAM",
  "SSD Sata",
  "SSD NVMe",
  "Placa de baza",
  "Placa video",
  "Sursa",
  "Carcasa",
  "Cooler",
];

for (const type of fixedTypes) {
  test(`${type} are implicit alocare fixă`, () => {
    assert.equal(getDefaultAssignmentMode(type), "fixed");
  });
}

// ============================================================
// VALORI NECUNOSCUTE SAU INCOMPLETE
// ============================================================

for (const type of [
  undefined,
  null,
  "",
  "   ",
  "Tip necunoscut",
  "Laptop necunoscut",
]) {
  test(`Returnează null pentru ${JSON.stringify(type)}`, () => {
    assert.equal(getDefaultAssignmentMode(type), null);
  });
}

// ============================================================
// NORMALIZAREA VALORILOR
// ============================================================

test("Elimină spațiile exterioare pentru alocarea mobilă", () => {
  assert.equal(getDefaultAssignmentMode("  Laptop  "), "mobile");
});

test("Elimină spațiile exterioare pentru alocarea fixă", () => {
  assert.equal(getDefaultAssignmentMode("  Monitor  "), "fixed");
});

test("Păstrează spațiile interioare ale denumirii", () => {
  assert.equal(getDefaultAssignmentMode("Access Point"), "fixed");
});

test("Respectă scrierea exactă a tipului de echipament", () => {
  assert.equal(getDefaultAssignmentMode("laptop"), null);
  assert.equal(getDefaultAssignmentMode("LAPTOP"), null);
});

// ============================================================
// PROPRIETĂȚI MOȘTENITE
// ============================================================

for (const type of [
  "constructor",
  "prototype",
  "__proto__",
  "toString",
  "valueOf",
  "hasOwnProperty",
]) {
  test(`Ignoră proprietatea ${type}`, () => {
    assert.equal(getDefaultAssignmentMode(type), null);
  });
}

// ============================================================
// INTEGRITATEA CONFIGURAȚIEI
// ============================================================

// Detectăm tipurile noi pentru care nu a fost stabilită
// o configurație implicită.
test("Toate tipurile existente au un mod implicit de alocare", () => {
  const missingTypes = EQUIPMENT_TYPES.filter(
    (type) => !Object.hasOwn(ASSIGNMENT_MODE_DEFAULTS, type),
  );

  assert.deepEqual(
    Array.from(missingTypes),
    [],
    `Lipsesc configurațiile pentru: ${missingTypes.join(", ")}`,
  );
});

// Detectăm configurațiile rămase după eliminarea
// sau redenumirea unui tip de echipament.
test("Configurația nu conține tipuri inexistente", () => {
  const unknownTypes = Object.keys(ASSIGNMENT_MODE_DEFAULTS).filter(
    (type) => !EQUIPMENT_TYPES.includes(type),
  );

  assert.deepEqual(
    unknownTypes,
    [],
    `Tipuri inexistente: ${unknownTypes.join(", ")}`,
  );
});

// Verificăm valorile permise în configurație.
test("Configurația conține exclusiv mobile sau fixed", () => {
  for (const [type, mode] of Object.entries(ASSIGNMENT_MODE_DEFAULTS)) {
    assert.ok(
      mode === "mobile" || mode === "fixed",
      `Mod de alocare invalid pentru ${type}`,
    );
  }
});

// Verificăm corespondența dintre configurație și funcția utilitară.
test("Funcția respectă configurația tuturor echipamentelor", () => {
  for (const type of EQUIPMENT_TYPES) {
    assert.equal(
      getDefaultAssignmentMode(type),
      ASSIGNMENT_MODE_DEFAULTS[type],
      `Configurație incorectă pentru ${type}`,
    );
  }
});
