// A held-out discrimination probe. Keep this outside the frozen fixture ledger.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Fixture } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { checkDerivations } from "../../../packages/ds-codegen/src/analytical/derivation.ts";
import { alphaRename } from "../../../packages/ds-codegen/src/analytical/alpha-rename.ts";
import { nameBlindMap } from "../../../packages/ds-codegen/src/analytical/quotient.ts";
import { checkSeparation, loadQuotientContext } from "../../../packages/ds-codegen/src/analytical/final-quotient.ts";

const key = { transformation: "nominal", key: true };
const qty = { transformation: "ratio", additivity: { kind: "additive" } };
const base = { grain: ["a", "b"], fields: { a: key, b: key, qty } };
const join = { kind: "join", from: "base", with: "other", cardinality: "one-to-one" };
const nest = { kind: "nest", from: "base", levels: ["a", "b"] };
const findings = {};
function sample(id, first, second, axis, illegal) {
  const relations = {
    base, other: { grain: ["a"], fields: { a: key } },
    first: { ...base, derivedBy: first }, second: { ...base, derivedBy: second },
    totals: { grain: [axis], fields: { [axis]: key, qty },
      derivedBy: { kind: "aggregate-to-grain", from: "first", toGrain: [axis] } },
  };
  const fixture = Fixture.parse({ id: "FX_SUBTOTAL_SWAP", structure: { relations },
    assertions: [{ kind: "aggregate", op: "min", relation: "base", field: "qty" }] });
  const codes = illegal ? ["REL_GRAIN_SUBTOTAL_MISMATCH"] : [];
  findings[id] = checkDerivations(fixture.structure);
  assert.deepEqual(findings[id].map(f => [f.kind, f.subject, f.evidenceClass, f.code]),
    codes.map(code => ["diagnostic", "totals", "schema", code]), id);
  return { id, renamed: alphaRename(fixture, nameBlindMap(fixture)),
    outcome: { status: illegal ? "illegal" : "admissible", codes, terms: [] } };
}

const specimens = [sample("firstJoin", join, nest, "b", false), sample("firstNest", nest, join, "b", true)];
sample("legalJoin", join, nest, "a", false);
sample("legalNest", nest, join, "a", false);
const ctx = loadQuotientContext("REL-VIEW-ALGEBRA-01");
const reduced = new Set(ctx.live);
for (const [id, verdict] of ctx.verdicts) {
  if (verdict === "unresolved" || verdict === "required-derived-vocabulary") reduced.delete(id);
}
function compare(live) {
  const corpus = checkSeparation({ ...ctx, live });
  const swap = checkSeparation({ ...ctx, live, specimens });
  assert(corpus.differingPairs > 0);
  assert.equal(swap.differingPairs, 1);
  return { corpus, swap };
}
const current = compare(ctx.live);
const hypothetical = compare(reduced);
console.log(JSON.stringify({
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  findings, current, hypothetical,
}, null, 2));
assert.deepEqual(current.corpus.collapsed, []);
assert.deepEqual(current.swap.collapsed, []);
// A change here calls for inspecting the basis and updating the interpretation.
// The experiment never changes a verdict or requires a real projection to collapse.
assert.deepEqual(hypothetical.corpus.collapsed, []);
assert.equal(hypothetical.swap.collapsed.length, 1);
