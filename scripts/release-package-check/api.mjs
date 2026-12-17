import { join } from "node:path";
import { readFileSync } from "node:fs";
import ts from "typescript";
import assert from "node:assert/strict";

// Follow re-exports from the installed declarations, including compound parts.
export function publicSurface(consumer, names) {
  const entries = {};
  for (const name of names) {
    const root = join(consumer, "node_modules", "@fsds", name);
    const pkg = JSON.parse(readFileSync(join(root, "package.json")));
    for (const [key, target] of Object.entries(pkg.exports)) {
      if (target?.types && !key.endsWith(".css")) entries[name + "/" + key] = join(root, target.types);
    }
  }
  const program = ts.createProgram(Object.values(entries), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [], noEmit: true, jsx: ts.JsxEmit.ReactJSX,
  });
  const checker = program.getTypeChecker();
  const result = {};
  for (const [entry, file] of Object.entries(entries)) {
    const source = program.getSourceFile(file);
    assert.ok(source, "Missing declaration " + file);
    const symbol = checker.getSymbolAtLocation(source);
    assert.ok(symbol, "Missing module " + file);
    const members = checker.getExportsOfModule(symbol).map(s => s.getName()).sort();
    assert.ok(members.length, "No API at " + entry);
    result[entry] = members;
  }
  return result;
}

