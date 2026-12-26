import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm utilitarul real pentru neutralizarea expresiilor regulate.
const escapeRegexModule = loadModule("src/shared/utils/escapeRegex.ts");

// Încărcăm constructorul filtrului cu dependențele reale.
const { buildNameFilter } = loadModule(
  "src/shared/server/filters/buildNameFilter.ts",
  {
    "@/shared/utils/escapeRegex": escapeRegexModule,
  },
);

// Normalizăm obiectele provenite din contextul izolat.
function buildFilter(name) {
  return structuredClone(buildNameFilter(name));
}

// ============================================================
// VALORI GOALE
// ============================================================

test("Returnează null pentru un șir gol", () => {
  assert.equal(buildFilter(""), null);
});

test("Returnează null pentru un șir format din spații", () => {
  assert.equal(buildFilter("     "), null);
});

test("Returnează null pentru caractere de spațiere", () => {
  assert.equal(buildFilter("\t\n  "), null);
});

// ============================================================
// CONSTRUIREA FILTRULUI
// ============================================================

test("Construiește filtrul după denumire", () => {
  assert.deepEqual(buildFilter("Test"), {
    name: {
      $regex: "Test",
      $options: "i",
    },
  });
});

test("Elimină spațiile de la începutul și sfârșitul valorii", () => {
  assert.equal(buildFilter("  Proiect Test  ").name.$regex, "Proiect Test");
});

test("Păstrează spațiile interioare", () => {
  assert.equal(buildFilter("Proiect  Test").name.$regex, "Proiect  Test");
});

test("Păstrează diacriticele românești", () => {
  assert.equal(
    buildFilter("Locație București").name.$regex,
    "Locație București",
  );
});

test("Permite căutarea fără diferențierea majusculelor", () => {
  assert.equal(buildFilter("test").name.$options, "i");
});

// ============================================================
// CARACTERE SPECIALE
// ============================================================

test("Neutralizează caracterele speciale din denumire", () => {
  assert.equal(buildFilter("Depozit (IT)+").name.$regex, "Depozit \\(IT\\)\\+");
});

test("Interpretează literalmente expresia .*", () => {
  assert.equal(buildFilter(".*").name.$regex, "\\.\\*");
});

// ============================================================
// COMPORTAMENTUL CĂUTĂRII
// ============================================================

test("Permite potrivirea parțială a denumirii", () => {
  const { name } = buildFilter("central");

  const regex = new RegExp(name.$regex, name.$options);

  assert.equal(regex.test("Depozit Central IT"), true);
  assert.equal(regex.test("Depozit Secundar"), false);
});

test("Returnează exclusiv filtrul pentru proprietatea name", () => {
  assert.deepEqual(Object.keys(buildFilter("Test")), ["name"]);
});

test("Returnează obiecte independente la apeluri succesive", () => {
  const first = buildNameFilter("Test");
  const second = buildNameFilter("Test");

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first.name, second.name);
});
