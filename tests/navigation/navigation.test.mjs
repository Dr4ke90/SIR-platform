import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Încărcăm numai configurația și regulile pure, fără Next.js sau MongoDB.
const modules = {};
function load(path) {
  const file = new URL("../../" + path + ".ts", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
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

const policy = modules["@/features/permissions/policy"] = load("src/features/permissions/policy");
const config = modules["./navigation.config"] = load("src/config/navigation/navigation.config");
const { navigation, paths, moduleIds } = config;
const { firstSection, sectionFor, canOpenSection } = load("src/config/navigation/navigation.utils");
modules["./equipmentCategorys"] = load("src/features/equipment/constants/equipmentCategorys");
const { equipmentFilters, matchesGroup } = load("src/features/equipment/constants/equipmentFilters");
const admin = { role: "admin" };
const user = (...rights) => ({ role: "user", rights });

test("Toate modulele și secțiunile active au pagini și căi unice", () => {
  const seen = new Set();
  for (const id of moduleIds) {
    const moduleConfig = navigation[id];
    const root = "../../src/app/(dashboard)" + (id === "admin" ? "/(adminOnly)" : "");
    assert.ok(firstSection(admin, id));
    for (const item of [moduleConfig, ...moduleConfig.sections]) {
      assert.ok(!seen.has(item.path));
      seen.add(item.path);
      if (item.access === "planned") {
        assert.equal(canOpenSection(admin, item), false);
        continue;
      }
      assert.ok(existsSync(new URL(root + item.path + "/page.tsx", import.meta.url)), item.path);
    }
  }
  assert.equal(moduleIds.length, 6);
});

test("Prima pagină permisă depinde de utilizator și respectă accesul Admin", () => {
  for (const id of moduleIds) {
    assert.equal(firstSection(null, id), undefined);
    assert.equal(firstSection(user(), id), undefined);
  }
  assert.equal(firstSection(user("entries.view"), "procurement").path, paths.entries);
  assert.equal(firstSection(user("returns.view"), "movements").path, paths.returns);
  assert.equal(firstSection(user("employees.view"), "hr").path, paths.employees);
  assert.equal(firstSection(user("projects.view"), "organization").path, paths.projects);
  assert.equal(firstSection(user(...policy.permissions), "admin"), undefined);
  assert.equal(firstSection(admin, "admin").path, paths.users);
});

test("Detaliile păstrează secțiunea activă fără potriviri parțiale", () => {
  assert.equal(sectionFor(paths.equipment + "/CTB1").path, paths.equipment);
  assert.equal(sectionFor(paths.equipment + "-vechi"), undefined);
});

test("Accesul exclusiv la tablete sau telefoane permite intrarea și selectează doar categoria permisă", () => {
  for (const [resource, value] of [["tablets", "tablete"], ["phones", "telefoane"]]) {
    const actor = user(resource + ".view");
    assert.equal(firstSection(actor, "inventory").path, paths.equipment);
    const filters = equipmentFilters(actor, "sisteme");
    assert.equal(filters.available.length, 1);
    assert.equal(filters.selected.value, value);
  }
});

test("Filtrele IT respectă permisiunile individuale și clasificarea din API", () => {
  const actor = user("equipment.view", "phones.view", "phones.edit");
  const { available, selected } = equipmentFilters(actor, "tablete");
  assert.equal(selected, undefined);
  assert.equal(available.length, 6);
  assert.ok(!available.some(group => group.value === "tablete"));
  const phones = equipmentFilters(actor, "telefoane").selected;
  assert.ok(matchesGroup({ id: "CTM1" }, phones));
  assert.ok(!matchesGroup({ id: "CTB1" }, phones));
  assert.equal(policy.can(actor, "equipment", "edit"), false);
  assert.equal(policy.can(actor, "phones", "edit"), true);
  assert.equal(equipmentFilters(admin, null).available.length, 7);
});

test("Adresele vechi trimit la noile pagini și păstrează secțiunea dispozitivelor mobile", async () => {
  const redirects = await load("next.config").default.redirects();
  const destination = source => redirects.find(item => item.source === source)?.destination;
  assert.equal(destination("/tablete"), paths.equipment + "?categorie=tablete");
  assert.equal(destination("/telefoane"), paths.equipment + "?categorie=telefoane");
  assert.equal(destination("/echipament-it/:id"), paths.equipment + "/:id");
  for (const [old, key] of Object.entries({
    angajati: "employees", proiecte: "projects", intrari: "entries",
    necesar: "requirements", predare: "handovers", retur: "returns", "echipament-it": "equipment",
  })) assert.equal(destination("/" + old), paths[key]);
});
