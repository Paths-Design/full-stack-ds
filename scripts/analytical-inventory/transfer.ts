import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { RelationalStructure } from "../../packages/ds-codegen/src/analytical/relation-model.js";
import { EXPERIMENT_TARGET, qualifyRelation, type CompositeInput, type Row } from "../../packages/ds-codegen/src/analytical/projection.js";
import { selectCompositeProgram, selectCompositeRealization, lowerSelectedComposite } from "../../packages/ds-codegen/src/analytical/composite-selection.js";
import { producePeerText } from "../../packages/ds-codegen/src/analytical/peer-text-probe.js";
import { decodeCompositeMetric } from "../../packages/ds-codegen/src/analytical/composite-artifacts.js";

const directory = process.argv[2];
assert(directory, "Supply an existing output directory");
const save = (file: string, value: unknown) =>
  writeFileSync(directory + "/" + file + ".json", JSON.stringify(value, null, 2) + "\n");
const expectation = JSON.parse(readFileSync(new URL("./transfer-expectations.json", import.meta.url), "utf8"));
const quantity = { transformation: "interval", unit: { units: ["mm"] } };
const probe = { ...quantity, bounds: { lower: "floor", upper: "ceiling" } };
const structure = RelationalStructure.parse({ relations: { calibration: {
  grain: ["station", "run"], fields: {
    station: { transformation: "nominal" }, run: { transformation: "nominal" },
    floor: quantity, ceiling: quantity, alpha: probe, beta: probe, operator: { transformation: "nominal" },
  },
} } });
const rows = [
  { station: "North", run: 1, floor: -2, alpha: 3, beta: 6, ceiling: 10, operator: "A" },
  { station: "North", run: "1", floor: 0, alpha: 5, beta: 7, ceiling: 12, operator: "B" },
  { station: "South", run: 2, floor: 1, alpha: 4, beta: 9, ceiling: 11, operator: "C" },
];
function select(population?: Row[]) {
  const result = qualifyRelation(structure, "calibration", population);
  const input: CompositeInput = { structure, inventory: EXPERIMENT_TARGET, composite: {
    combinator: "facet", partition: "station", policy: { position: "shared" },
    parts: [{ kind: "composite", composite: { combinator: "layer", sharing: { position: "shared" },
      parts: ["alpha", "beta"].map(field => ({ kind: "qualified", field, result, channel: "position" })),
    } }],
  } };
  return selectCompositeProgram(input, { kind: "readback" });
}
function realize(selection: ReturnType<typeof select>, capabilities: readonly string[]) {
  if (selection.kind !== "selected") return selection;
  const metric = capabilities.includes("position");
  if (!metric && !capabilities.includes("text")) return { kind: "unsupported" as const, reason: "No output capability" };
  const choice = selectCompositeRealization(selection.program, metric
    ? { kind: "metric", scale: { origin: 40, unitsPerValue: 8 } } : { kind: "readback" });
  return choice.kind === "selected" ? lowerSelectedComposite(choice.program) : choice;
}
save("source", { structure, rows });
const selected = select(rows);
const outputs = {
  metric: realize(selected, ["position", "text"]),
  readback: realize(selected, ["text"]),
  neither: realize(selected, []),
  aboveCeiling: select([{ ...rows[0], beta: 11 }, ...rows.slice(1)]),
  missingPopulation: select(),
};
save("transfer", outputs);
console.log(Object.entries(outputs).map(([k,v]) => [k,v.kind,"reason" in v ? v.reason : ""]));
assert(outputs.metric.kind === "composite-metric" && outputs.readback.kind === "composite-readback");
assert.deepEqual(decodeCompositeMetric(outputs.metric), outputs.readback.carrier);
assert.equal(outputs.aboveCeiling.kind, expectation.controls.aboveCeiling);
assert.equal(outputs.missingPopulation.kind, expectation.controls.missingPopulation);
assert.equal(outputs.neither.kind, "unsupported");
const observed = outputs.readback.carrier.datasets[0].result.observations;
assert.deepEqual(observed.map(o => expectation.columns.map((field: string) => o.values[field] ?? o.key.find(p => p.field === field)?.value)), expectation.expected);
const lines = producePeerText(selected), paragraphs = producePeerText(selected, "paragraphs");
const changed = producePeerText(select(rows.map(row => ({ ...row, operator: "other" }))));
save("peers", { lines, paragraphs, changed });
assert(lines.kind === "peer-text-probe" && paragraphs.kind === lines.kind && changed.kind === lines.kind);
assert.notEqual(lines.text, paragraphs.text);
assert.equal(lines.text.replace(/\s+/g," "), paragraphs.text.replace(/\s+/g," "));
assert.deepEqual(lines.loss, paragraphs.loss);
assert.deepEqual(lines.loss.values.map(v => v.field), ["operator","operator","operator"]);
assert.equal(changed.text, lines.text);
const budget = expectation.localProbeBudget;
const samples = [];
for (const count of [16, 128, 512, 1024]) {
  const population = Array.from({ length: count }, (_, i) => ({ ...rows[i % 3], run: i }));
  const durations = [];
  let bytes = 0;
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    const result = realize(select(population), ["position", "text"]);
    durations.push(performance.now() - start);
    assert(result.kind === "composite-metric");
    assert.equal(result.carrier.datasets[0].result.observations.length, count);
    bytes = Buffer.byteLength(JSON.stringify(result));
  }
  const p95 = [...durations].sort((a,b) => a-b)[18];
  samples.push({ count, bytes, p95, durations, rss: process.memoryUsage().rss });
  console.log({ count, bytes, p95 });
  save("load", { budget, samples });
}
assert.equal(samples.at(-1)?.count, budget.maxObservations);
assert(samples.every(s => s.p95 <= budget.p95Ms && s.bytes <= budget.maxBytes), "Local preview budget exceeded");
