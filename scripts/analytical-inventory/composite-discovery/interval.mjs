import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lowerSelectedComposite } from "../../../packages/ds-codegen/src/analytical/composite-selection.ts";
import { readFileSync } from "node:fs";
import { discoverComposites } from "../../../packages/ds-codegen/src/analytical/composite-discovery.ts";
import { qualifyRelation, EXPERIMENT_TARGET } from "../../../packages/ds-codegen/src/analytical/projection.ts";
import { loadOracle } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { compositeWitnesses } from "../../analytical-composite-preview.ts";

const bytes = readFileSync(new URL("interval.json", import.meta.url));
assert.equal(createHash("sha256").update(bytes).digest("hex"), "a14f016c9dc4f6729e3378bf1cd1aff45ea3cee74e6ff35013c0523b831e89e8");
const expected = JSON.parse(bytes);
const oracle = loadOracle();
const fixture = structuredClone(oracle.fixtures.get("FX_P_OHLC_PAIR"));
const { structure } = fixture;
for (const field of ["low", "high", "open", "close"]) structure.relations.candles.fields[field].unit = { units: ["u"] };
const rows = expected.rows.map(row => Object.fromEntries(expected.columns.map((k, i) => [k, row[i]])));
fixture.evidence.rows.candles = rows;
assert.deepEqual(oracle.validate(fixture), []);

function describe(tree) {
  const nested = tree.parts.length === 1 && tree.parts[0].kind === "composite";
  const group = nested ? tree.parts[0].composite : tree;
  assert.deepEqual(group.parts.map(p => [p.field, p.channel]), [["open", "position"], ["close", "position"]]);
  if (nested || tree.combinator === "layer") {
    assert.equal(group.combinator, "layer");
    assert.deepEqual(group.sharing, { position: "shared" });
  }
  if (tree.combinator === "layer") return "plain";
  assert.equal(tree.combinator, "facet");
  const policy = { shared: "shared", free: "independent" }[tree.policy.position];
  return [tree.partition, ...(nested ? ["layer"] : []), policy].join(":");
}

// Check the serialized positions themselves against input facts. Comparing
// just the two decoders lets the same association error pass on both sides.
function recover(artifact, scenario, id) {
  const { composition, datasets } = artifact.carrier;
  assert.equal(describe(composition), id);
  const parts = composition.combinator === "layer" ? composition.parts : composition.parts[0].composite.parts;
  if (artifact.kind === "composite-metric") assert.deepEqual(artifact.scale, { origin: 0, unitsPerValue: 2 });
  return parts.map(({ field, dataset }) => {
    const matches = datasets.filter(d => d.id === dataset);
    assert.equal(matches.length, 1);
    const { observations, fields, grain } = matches[0].result;
    assert.deepEqual(grain, ["symbol", "period"]);
    assert.equal(observations.length, rows.length);
    for (const f of ["low", field, "high"]) assert.deepEqual(fields[f].unit.units, ["u"]);
    return rows.map(({ symbol, period, low, high, open, close }, i) => {
      const key = [{ field: "symbol", value: symbol }, { field: "period", value: period }];
      const entries = observations.filter(o => JSON.stringify(o.key) === JSON.stringify(key));
      assert.equal(entries.length, 1);
      const [entry] = entries;
      const closing = scenario === "swapWithinMargins" ? expected.swapWithinMargins[i] : close;
      const values = ["low", field, "high"].map(f => artifact.kind === "composite-metric" ? entry.positions[f] / 2 : entry.values[f]);
      assert.deepEqual(values, [low, field === "open" ? open : closing, high]);
      return { key, field, values };
    });
  });
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const cases = {};
for (const name of [...expected.positive, ...Object.keys(expected.negative), "budget"]) {
  const other = structuredClone(rows);
  if (name === "reverseCloseRows") other.reverse();
  if (name === "extraVolume") other[0].volume += 500;
  if (name === "swapWithinMargins") other.forEach((r, i) => { r.close = expected.swapWithinMargins[i]; });
  if (name === "differentUpper") other[0].high++;
  if (name === "missingUpper") delete other[0].high;
  if (name === "aboveUpper") other[0].close = other[0].high + 1;
  if (name === "differentKey") other[0].symbol = "new";
  const readings = ["open", "close"].map((field, i) => ({
    result: qualifyRelation(structure, "candles", i ? other : rows), field, channels: ["position"],
  }));
  const { complete, candidates } = discoverComposites({
    structure, inventory: EXPERIMENT_TARGET, readings, limit: name === "budget" ? expected.budget : 100,
  });
  const ids = candidates.map(c => describe(c.composite));
  const outcomes = Object.fromEntries(candidates.map((c, i) => [ids[i], [c.readback.kind, c.metric.kind]]));
  const observations = {};
  cases[name] = { complete, outcomes, observations };
  if (name === "budget") {
    assert.equal(complete, false);
    assert.equal(ids.length, expected.budget);
    continue;
  }
  assert.equal(complete, true);
  assert.deepEqual(ids.sort(), [...expected.programs].sort());
  if (expected.positive.includes(name)) {
    for (const { composite, readback, metric } of candidates) {
      if (metric.kind !== "selected") continue;
      const id = describe(composite);
      const wire = selection => JSON.parse(JSON.stringify(lowerSelectedComposite(selection.program)));
      const geometry = wire(metric);
      const text = wire(readback);
      assert.equal(geometry.kind, "composite-metric");
      assert.equal(text.kind, "composite-readback");
      observations[id] = recover(geometry, name, id);
      assert.deepEqual(observations[id], recover(text, name, id));
      if (name === "swapWithinMargins") {
        const target = geometry.carrier.datasets.find(d => d.id === geometry.carrier.composition.parts
          .flatMap(p => p.kind === "composite" ? p.composite.parts : [p]).find(p => p.field === "close").dataset);
        for (const entry of target.result.observations) {
          const original = rows.find(row => entry.key.every(k => row[k.field] === k.value));
          entry.positions.close = original.close * 2;
        }
        assert.throws(() => recover(geometry, name, id), { code: "ERR_ASSERTION" });
      }
    }
  }
  for (const [id, [readback, metric]] of Object.entries(outcomes)) {
    if (expected.positive.includes(name)) {
      assert.equal(readback, "selected");
      assert.equal(metric, expected.metric.includes(id) ? "selected" : "unsupported");
    } else if (expected.metric.includes(id)) {
      assert.equal(metric, expected.negative[name]);
      assert.equal(readback, name === "differentUpper" ? "selected" : expected.negative[name]);
    }
  }
}

const witnesses = compositeWitnesses();
const preview = {};
for (const [name, scenario] of Object.entries({
  "Period comparison": "reverseCloseRows", "Reassigned closes": "swapWithinMargins",
  "Different upper limits": "differentUpper", "Missing upper limit": "missingUpper",
  "Outside interval": "aboveUpper", "Different population": "differentKey", "Interrupted periods": "budget",
})) {
  const matches = witnesses.filter(w => w.name === name);
  assert.equal(matches.length, 1);
  const [item] = matches;
  const { complete, outcomes } = cases[scenario];
  assert.equal(item.discovery.complete, complete);
  assert.equal(item.discovery.considered, Object.keys(outcomes).length);
  const [status, metric] = complete ? outcomes["period:layer:shared"] : [expected.budgetExpected];
  assert.equal(item.status, status);
  assert.equal(!!item.readback, status === "selected");
  assert.equal(!!item.metric, metric === "selected");
  if (item.readback) {
    assert.equal(item.metricStatus, metric);
    assert.equal(describe(item.readback.carrier.composition), "period:layer:shared");
  }
  preview[name] = item;
}
assert.equal(git("rev-parse", "HEAD"), revision);
assert.equal(git("status", "--short"), changes);
console.log(JSON.stringify({ revision, changes, cases, preview }, null, 2));
