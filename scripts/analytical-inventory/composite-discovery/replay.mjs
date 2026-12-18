import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { cases, predict, source, holdout, interrupted, panels } from "./oracle.mjs";
import { bindOperation, EXPERIMENT_TARGET, qualifyRelation } from "../../../packages/ds-codegen/src/analytical/projection.ts";
import { RelationalStructure } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { lowerSelectedComposite } from "../../../packages/ds-codegen/src/analytical/composite-selection.ts";
import { decodeCompositeMetric, decodeCompositeReadback } from "../../../packages/ds-codegen/src/analytical/composite-artifacts.ts";

const digest = createHash("sha256").update(readFileSync(new URL("./oracle.mjs", import.meta.url))).digest("hex");
assert.equal(digest, "7c03622ce713b633006e255bcea32e4dbe74aed5bdb4638eb860124d5e0ec04f");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const file = new URL("../../../packages/ds-codegen/src/analytical/composite-discovery.ts", import.meta.url);
const report = { revision: git("rev-parse", "HEAD"), changes: git("status", "--porcelain"), digest, cases: {}, failures: [] };

function request(name) {
  const { relation, keys, measures, rows } = structuredClone(name === "holdout" ? holdout : source);
  const [site, day] = keys;
  const [lower, upper] = name === "holdout" ? ["floor", "ceiling"] : ["low", "high"];
  const quantity = () => ({ transformation: "ratio", unit: { units: ["kg"] } });
  const fields = { [site]: { transformation: "nominal" }, [day]: { transformation: "interval", temporality: { kind: "interval" } },
    [lower]: quantity(), [upper]: quantity() };
  for (const field of measures) fields[field] = { ...quantity(), bounds: { lower, upper } };
  if (name === "missing") delete fields[measures[1]].unit;
  if (name === "incompatible") fields[measures[1]].unit.units = ["s"];
  if (name === "extra") {
    fields.ambient = quantity();
    for (const row of rows) row.ambient = 100000;
  }
  if (name === "invalid") rows[0][measures[1]] = 99;
  if (name === "absent") delete rows[0][upper];
  if (name === "empty") rows.length = 0;
  const structure = RelationalStructure.parse({ relations: { [relation]: { grain: keys, fields } } });
  const inventory = structuredClone(EXPERIMENT_TARGET);
  if (name === "depleted") inventory.channels = [];
  if (name === "noLength") inventory.channels = inventory.channels.filter(ch => ch !== "length");
  const readings = measures.map((field, i) => {
    const other = structuredClone(rows);
    if (i && name === "permuted") other.reverse();
    if (i && name === "wrongKey") other[0][site] = 3;
    if (i && name === "shifted") other[0][upper]++;
    const channels = i && ["choice", "noLength"].includes(name) ? ["length", "position", "position"] : ["position"];
    return { result: qualifyRelation(structure, relation, other), field, channels };
  });
  const input = { structure, inventory, readings, limit: 100 };
  if (name === "hosted" || name === "noBudget") {
    input.cell = { host: { coordinate: "cartesian", dimension: "position", measure: "length", baseline: "zero",
      task: "magnitude-comparison", claims: [], operation: bindOperation(structure, { relation, field: measures[0], op: "sum", along: [day] }) },
      budget: name === "hosted" ? ["position"] : [], cellBaseline: "zero" };
  }
  return input;
}

// Describe actual trees independently of enumeration order.
function identify(tree, input) {
  const fields = input.readings.map(r => r.field);
  const channels = [];
  function part(p) {
    if (p.kind === "composite") return shape(p.composite);
    assert.equal(p.kind, "qualified");
    channels.push(p.channel);
    return fields.indexOf(p.field);
  }
  function shape(c) {
    if (c.combinator === "embed") return "[" + part(c.part) + "]";
    if (c.combinator === "layer") {
      const repeated = c.parts.map(p => p.channel).filter((ch, i, all) => all.indexOf(ch) !== i);
      assert.deepEqual(c.sharing, Object.fromEntries(repeated.map(ch => [ch, "shared"])));
      return "L" + c.parts.map(part).join("");
    }
    assert.equal(c.combinator, "facet");
    const groups = c.parts.map(part).join("/");
    assert.deepEqual(Object.keys(c.policy).sort(), [...new Set(channels)].sort());
    const policy = [...new Set(channels)].map(ch => c.policy[ch] === "shared" ? "+" : "-").join("");
    return groups + "@" + input.readings[0].result.grain.indexOf(c.partition) + policy;
  }
  const form = shape(tree);
  return channels.map(ch => ({ position: "P", length: "L" })[ch]).join("") + ":" + form;
}

if (!existsSync(file)) report.failures.push("no composite discovery module");
else {
  const { discoverComposites } = await import(file.href);
  for (const [name, expected] of Object.entries(cases)) {
    const input = request(name);
    const found = discoverComposites(input);
    const actual = {};
    for (const { composite, readback, metric } of found.candidates) {
      const id = identify(composite, input);
      assert(!Object.hasOwn(actual, id), id);
      actual[id] = [readback.kind, metric.kind];
      if (metric.kind !== "selected") continue;
      assert.equal(readback.kind, "selected");
      assert.equal(metric.program.carrier, readback.program.carrier);
      const wire = selection => JSON.parse(JSON.stringify(lowerSelectedComposite(selection.program)));
      const a = wire(readback), b = wire(metric);
      const recovered = decodeCompositeMetric(b);
      assert.deepEqual(decodeCompositeReadback(a), recovered);
      if (id === "PP:L01@0+" && name === "paired") {
        report.witness = { readback: a, metric: b };
        const p = recovered.judgment.verdict.panels.map(x => [x.value, x.keys.length]);
        assert.deepEqual(p.sort((x, y) => y[1] - x[1]), panels);
      }
    }
    const wanted = Object.fromEntries(Object.entries(expected).flatMap(([ch, forms]) =>
      forms.map(form => [ch + ":" + form, predict(name, ch, form)])));
    report.cases[name] = { complete: found.complete, actual, wanted };
    if (!found.complete) report.failures.push([name, "incomplete"]);
    for (const id of new Set([...Object.keys(wanted), ...Object.keys(actual)]))
      if (JSON.stringify(wanted[id]) !== JSON.stringify(actual[id])) report.failures.push([name, id, wanted[id], actual[id]]);
  }
  const cut = discoverComposites({ ...request("paired"), limit: interrupted.limit });
  report.interrupted = { limit: interrupted.limit, complete: cut.complete, visited: cut.candidates.length };
  assert.deepEqual(report.interrupted, interrupted);
  assert(report.witness);
}
console.log(JSON.stringify(report, null, 2));
if (report.failures.length) process.exitCode = 1;
