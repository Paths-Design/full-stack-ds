import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The shared provider modules each initialize an independent React context.
// Keep the public barrel's primitives-then-tokens order in the split bundle.
// Only the unmapped import prefix can move. Do not sort arbitrary imports.
export function orderImports(root, primitives, tokens, map) {
  const shared = /^import \{\n(?: {2}[\w$]+,?\n)+\} from "(\.\.?\/chunk-[A-Z0-9]+\.js)";\n/;
  const imports = new Map();
  let rest = root;
  for (const [source, binding] of [[primitives, "FsdsMessagesProvider"], [tokens, "FsdsThemeProvider"]]) {
    const match = shared.exec(source);
    assert.ok(match && match[1].startsWith("../") && match[0].includes("  " + binding + ","), "Unexpected public entry import");
    imports.set(match[1].slice(3), binding);
  }
  assert.equal(imports.size, 2, "Expected independent shared modules");
  const blocks = new Map();
  for (let i = 0; i < imports.size; i++) {
    const match = shared.exec(rest);
    assert.ok(match && match[1].startsWith("./"), "Expected shared import prefix");
    const file = match[1].slice(2);
    assert.ok(imports.has(file) && match[0].includes("  " + imports.get(file) + ","), "Unexpected shared module");
    blocks.set(file, match[0]);
    rest = rest.slice(match[0].length);
  }
  assert.equal(blocks.size, imports.size, "Duplicate shared module");
  assert.ok(!shared.test(rest), "Additional shared import");
  const prefix = Array.from(imports.keys(), file => blocks.get(file)).join("");
  assert.ok(map.version === 3 && !map.sections && map.mappings.startsWith(";".repeat(prefix.split("\n").length - 1)), "Mapped shared import prefix");
  return prefix + rest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const read = name => readFileSync(join(dist, name), "utf8");
  const root = read("index.js");
  const ordered = orderImports(root, read("primitives/index.js"), read("tokens/index.js"), JSON.parse(read("index.js.map")));
  if (root !== ordered) writeFileSync(join(dist, "index.js"), ordered);
}
