import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { emittedPackageSample } from "./watch.mjs";

test("a missing file discards the entire observation until a complete rebuild", t => {
  const root = mkdtempSync(join(tmpdir(), "fsds-watch-sample-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const sample = () => emittedPackageSample(root, "runtime-current", "type-current");
  const file = name => join(root, "dist", name);
  assert.equal(sample(), false);
  mkdirSync(file("primitives"), { recursive: true });
  for (const name of ["index.cjs", "primitives/index.cjs"]) {
    writeFileSync(file(name), 'module.exports = require("./index.js")');
  }
  writeFileSync(file("index.js"), "runtime-old");
  writeFileSync(file("primitives/index.js"), "runtime-current");
  writeFileSync(file("primitives/index.d.ts"), "type-current");
  assert.equal(sample(), false);
  writeFileSync(file("primitives/index.d.cts"), "type-current");
  assert.equal(sample(), true);

  // A listed .js entry disappears at read time even though every probe is present.
  const removed = file("replaced.js");
  symlinkSync(file("missing"), removed);
  assert.equal(sample(), false);
  unlinkSync(removed);
  writeFileSync(file("primitives/index.js"), "runtime-old");
  assert.equal(sample(), false);
  writeFileSync(file("primitives/index.js"), "runtime-current");
  assert.equal(sample(), true);

  mkdirSync(removed);
  assert.throws(sample, { code: "EISDIR" });
});
