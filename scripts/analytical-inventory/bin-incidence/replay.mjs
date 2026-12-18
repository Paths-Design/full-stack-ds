// Run from the repository root with tsx. The row calculation supplies independent
// counterexamples. The schema judge never sees those rows.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { loadCensus } from "../../../packages/ds-codegen/src/analytical/census.ts";
import { checkWitness, loadOracle, loadWitnesses, primitiveRatified } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { termsOf } from "../../../packages/ds-codegen/src/analytical/judgment.ts";

const expected = JSON.parse(readFileSync(new URL("./expected.json", import.meta.url), "utf8"));
const coordinate = "relation.derivedBy.bin.field#incidence";
const candidates = loadWitnesses().witnesses.filter(w => w.coordinates.length === 1 && w.coordinates[0] === coordinate);
assert.equal(candidates.length, 1);
const [witness] = candidates;
const census = loadCensus();
const oracle = loadOracle();
const check = w => checkWitness(w, census, oracle);
const held = check(witness);
assert.deepEqual(held.failures, []);
assert.deepEqual([...primitiveRatified([witness])], [coordinate]);

const controls = {
  same: { ...witness, b: witness.a },
  wrongCoordinate: { ...witness, coordinates: ["relation.derivedBy.project.keep#incidence"] },
  wrongTerm: { ...witness, b: { ...witness.b, outcome: { ...witness.b.outcome, terms: ["null:missing-mechanism"] } } },
};
const failures = Object.fromEntries(Object.entries(controls).map(([k, w]) => [k, check(w).failures.map(f => f.code)]));
assert.deepEqual(failures, {
  same: ["IDENTICAL_STIMULI", "SAME_OUTCOME"],
  wrongCoordinate: ["NO_COLLISION"],
  wrongTerm: ["OUTCOME_NOT_OBSERVED"],
});

function rowsFor(rows, field) {
  const projected = rows.map(({ reading_id, value }) => {
    const row = { reading_id, value };
    row[field] = Math.floor(row[field] / expected.width) * expected.width;
    return row;
  });
  const keys = projected.map(row => row.reading_id);
  return { projected, keys, unique: new Set(keys).size === keys.length };
}

const results = {};
for (const [side, field] of [["a", "value"], ["b", "reading_id"]]) {
  assert.equal(witness[side].base, expected.base);
  const { structure, assertions, evidence } = held[side].fixture;
  const { readings, bucketed } = structure.relations;
  for (const rel of [readings, bucketed]) {
    assert.deepEqual(rel.grain, ["reading_id"]);
    assert.equal(rel.fields.reading_id.transformation, "ratio");
    assert.equal(rel.fields.value.transformation, "ratio");
  }
  assert.deepEqual(bucketed.derivedBy, { kind: "bin", from: "readings", field, closure: "left-closed" });
  const judgment = judge(structure, assertions, evidence);
  const rows = rowsFor(expected.rows, field);
  const separated = rowsFor([expected.rows[0], { ...expected.rows[1], reading_id: 21 }], field);
  assert.equal(separated.unique, true);
  assert.deepEqual({ keys: rows.keys, unique: rows.unique, status: judgment.status, terms: termsOf(judgment) }, expected.expected[field]);
  results[field] = { rows, separated, judgment };
}
const changed = structuredClone(held.a.fixture);
changed.structure.relations.bucketed.derivedBy.field = "reading_id";
assert.deepEqual(changed, held.b.fixture);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
console.log(JSON.stringify({
  revision: git("rev-parse", "HEAD"),
  changes: git("status", "--short", "--", "packages/ds-codegen/src/analytical", "packages/ds-contracts/analytical-fixtures", "scripts/analytical-inventory/bin-incidence"),
  coordinate, results, failures, isolation: held.isolation,
}, null, 2));
