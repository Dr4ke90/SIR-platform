import test from "node:test";
import assert from "node:assert/strict";

import { loadModule } from "../helpers/loadModule.mjs";

// Încărcăm funcția reală într-un mediu izolat.
const { escapeRegex } = loadModule("src/shared/utils/escapeRegex.ts");

// ============================================================
// VALORI OBIȘNUITE
// ============================================================

test("Păstrează un text fără caractere speciale", () => {
  assert.equal(escapeRegex("Lenovo ThinkPad"), "Lenovo ThinkPad");
});

test("Păstrează un șir gol", () => {
  assert.equal(escapeRegex(""), "");
});

test("Păstrează diacriticele românești", () => {
  assert.equal(escapeRegex("Rețea și comunicații"), "Rețea și comunicații");
});

test("Păstrează spațiile interioare și exterioare", () => {
  assert.equal(escapeRegex("  HP  EliteDesk  "), "  HP  EliteDesk  ");
});

// ============================================================
// CARACTERE SPECIALE
// ============================================================

const specialCharacters = [
  ".",
  "*",
  "+",
  "?",
  "^",
  "$",
  "{",
  "}",
  "(",
  ")",
  "|",
  "[",
  "]",
  "\\",
];

// Verificăm individual fiecare caracter special.
for (const character of specialCharacters) {
  test(`Neutralizează caracterul special ${character}`, () => {
    assert.equal(escapeRegex(character), `\\${character}`);
  });
}

// ============================================================
// CĂUTĂRI SPECIFICE INVENTARULUI
// ============================================================

test("Neutralizează punctul din specificațiile tehnice", () => {
  assert.equal(escapeRegex("Display 15.6"), "Display 15\\.6");
});

test("Neutralizează parantezele din denumirea unui model", () => {
  assert.equal(escapeRegex("Monitor (24)"), "Monitor \\(24\\)");
});

test("Neutralizează semnul plus din configurație", () => {
  assert.equal(escapeRegex("USB-C + HDMI"), "USB-C \\+ HDMI");
});

test("Neutralizează mai multe caractere speciale simultan", () => {
  assert.equal(
    escapeRegex("Laptop (15.6) + SSD"),
    "Laptop \\(15\\.6\\) \\+ SSD",
  );
});

// ============================================================
// INTERPRETAREA LITERALĂ A CĂUTĂRILOR
// ============================================================

test("Interpretează literalmente expresia .*", () => {
  const regex = new RegExp(escapeRegex(".*"), "i");

  assert.equal(regex.test("Lenovo"), false);
  assert.equal(regex.test("Test .*"), true);
});

test("Permite căutarea parțială fără diferențierea majusculelor", () => {
  const regex = new RegExp(escapeRegex("lenovo"), "i");

  assert.equal(regex.test("Lenovo ThinkPad T14"), true);
  assert.equal(regex.test("HP EliteDesk"), false);
});

test("Punctul din denumire este interpretat literal", () => {
  const regex = new RegExp(escapeRegex("15.6"), "i");

  assert.equal(regex.test("Display 15.6"), true);
  assert.equal(regex.test("Display 15X6"), false);
});
