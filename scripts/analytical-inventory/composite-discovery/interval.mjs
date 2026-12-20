import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
  cases[name] = { complete, outcomes };
  if (name === "budget") {
    assert.equal(complete, false);
    assert.equal(ids.length, expected.budget);
    continue;
  }
  assert.equal(complete, true);
  assert.deepEqual(ids.sort(), [...expected.programs].sort());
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
console.log(JSON.stringify({ cases, preview }, null, 2));
