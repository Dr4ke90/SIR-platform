import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Încărcăm un modul TypeScript într-un context izolat,
// folosind exclusiv dependențele furnizate de test.
export function loadModule(path, dependencies = {}) {
  const source = readFileSync(path, "utf8");

  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });

  const exports = {};

  runInNewContext(outputText, {
    exports,
    Response,
    RangeError,
    URLSearchParams,

    require(name) {
      if (Object.hasOwn(dependencies, name)) {
        return dependencies[name];
      }

      throw new Error(`Dependență nesimulată: ${name}`);
    },
  });

  return exports;
}
