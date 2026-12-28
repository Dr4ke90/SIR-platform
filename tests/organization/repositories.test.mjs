import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Încărcăm numai repository-urile cu modele simulate, fără Next.js sau MongoDB.
// Înregistrăm dependențele comune ale repository-urilor.
const modules = {
  "@/shared/server/repositories/findEntitiesByIds": {
    findEntitiesByIds() {
      throw new Error(
        "Căutarea după identificatori nu este așteptată în acest test.",
      );
    },
  },
  "@/shared/server/repositories/findEntityIdsByName": {
    // Aceste teste verifică exclusiv listarea și salvarea entităților.
    // Căutarea după denumire este testată separat.
    findEntityIdsByName() {
      throw new Error(
        "Căutarea după denumire nu este așteptată în acest test.",
      );
    },
  },
};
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

// Simulăm colecțiile separat pentru a verifica în special filtrul de tip din datele vechi.
for (const key of ["department", "location", "stockroom"]) {
  test(
    key +
      " combină doar înregistrările proprii și scrie entitățile noi separat",
    async () => {
      const current = [{ id: "nou", name: "B" }];
      const previous = [
        { kind: key + "s", id: "vechi", name: "A" },
        { kind: "altul", id: "extern", name: "C" },
      ];
      const model = (rows) => ({
        default: {
          find(filter) {
            return {
              lean: () =>
                rows.filter((row) => !filter.kind || row.kind === filter.kind),
            };
          },
          exists(filter) {
            return {
              collation: () =>
                rows.some(
                  (x) =>
                    x.name === filter.name &&
                    (!filter.kind || x.kind === filter.kind),
                ),
            };
          },
          create(data) {
            rows.push(data);
          },
        },
      });
      modules["@/infrastructure/database/legacyUnit.model"] = model(previous);
      modules["../models/" + key + ".model"] = model(current);
      const repo = load(
        "src/features/" + key + "s/server/repositories/" + key + "Repo",
      );
      assert.deepEqual(
        Array.from(await repo.list(), (x) => x.id),
        ["vechi", "nou"],
      );
      assert.equal(await repo.save("A", "duplicat", true), false);
      assert.equal(await repo.save("D", "creat", true), true);
      assert.equal(previous.length, 2);
      assert.equal(current.at(-1).id, "creat");
    },
  );
}
