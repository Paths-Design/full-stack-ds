// Run against the exchange files from the dated lot Playwright case.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { projectLots } from "./lot-readback.ts";

const [source, output, godot] = process.argv.slice(2);
const load = path => JSON.parse(readFileSync(path, "utf8"));
const expected = load(new URL("./comparison-peer.json", import.meta.url));
// Same dated answer under a text-only inventory. Never substitute the default exchange.
const expectedCases = { ...expected.cases, "text-only": expected.cases["lots-0"] };
const responses = {};
for (const id of ["lots-0", "lots-6", "missing", "text-only"]) {
  const file = load(resolve(source, id + ".json"));
  const response = (file.exchange ?? file).response;
  assert.equal(response.kind, "comparison");
  if (id === "text-only") {
    assert.deepEqual(response.result.artifact.carrier.composition.policy, { text: "shared" });
  }
  responses[id] = response.result;
}
const cases = Object.keys(expectedCases).map(id => ({
  id, spacing: id === "restored" ? 9 : 2,
  projection: projectLots(responses[id === "withoutText" || id === "restored" ? "lots-0" : id], id !== "withoutText"),
}));
mkdirSync(output, { recursive: false });
const inputs = resolve(output, "inputs.json");
const observed = resolve(output, "observations.json");
writeFileSync(inputs, JSON.stringify(cases, null, 2));
const log = execFileSync(godot, ["--headless", "--path", "scripts/analytical-inventory/godot",
  "--script", resolve(import.meta.dirname, "comparison-peer.gd"), "--", inputs, observed], { timeout: 60000 });
writeFileSync(resolve(output, "engine.log"), log);
const { version, cases: readings, captions } = load(observed);
for (const [id, dates] of Object.entries(expectedCases)) {
  const cells = readings[id];
  const caption = captions[id];
  if (typeof dates === "string") assert.equal(caption, null, id);
  else {
    assert.equal(caption?.text, "Stock by warehouse and product (items)", id);
    assert.ok(caption.visible && caption.w > 0 && caption.h > 0 && caption.bottom <= cells[0].y, id);
  }
  assert.ok(cells.every(c => c.visible && c.w > 0 && c.h > 0), id);
  if (typeof dates === "string") {
    assert.equal(cells.length, 1);
    assert.ok(cells[0].text.startsWith(dates + ": "), id);
  } else {
    assert.deepEqual(cells.map(c => c.text), ["Warehouse", "Product", ...dates, "Change", ...expected.rows.flat()], id);
    for (const [i, c] of cells.entries()) {
      if (i % 5) assert.ok(c.x >= cells[i - 1].x + cells[i - 1].w && c.y === cells[i - 1].y, id);
      if (i >= 5) assert.ok(c.y >= cells[i - 5].y + cells[i - 5].h, id);
    }
  }
}
assert.ok(readings.restored[5].y > readings["lots-0"][5].y);
console.log(JSON.stringify({ version, source, output, observations: Object.fromEntries(
  Object.entries(readings).map(([key, cells]) => [key, cells.map(c => c.text)])) }, null, 2));
