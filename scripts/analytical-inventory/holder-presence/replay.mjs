import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { loadOracle, loadWitnesses, checkWitness, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { canonical, nameBlindMap } from "../../../packages/ds-codegen/src/analytical/quotient.ts";
import { alphaRename } from "../../../packages/ds-codegen/src/analytical/alpha-rename.ts";
import { executePlan, wouldChange } from "../../../packages/ds-codegen/src/analytical/erasure-plan.ts";
import { claimedFootprints, readSupport } from "../../../packages/ds-codegen/src/analytical/support.ts";
import { loadQuotientContext, readCoordinate, retained } from "../../../packages/ds-codegen/src/analytical/final-quotient.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const bytes = readFileSync(new URL("./expected.json", import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
assert.equal(digest, "a45d417649982415f7d2a10511c4ac460007e8aaab1b206d3ee28096f2a4f9a9");
const oracle = loadOracle();
const ctx = loadQuotientContext("REL-VIEW-ALGEBRA-01", oracle);
const footprint = claimedFootprints();
const byId = new Map(ctx.census.map(c => [c.id, c]));
const filed = loadWitnesses().witnesses;

function observe(f, code, subject, domain) {
  assert.deepEqual(oracle.validate(f), []);
  const j = judge(f.structure, f.assertions, f.evidence);
  assert.equal(j.status, code ? "illegal" : "admissible");
  assert.deepEqual(j.obligations, []);
  for (const key of ["diagnostics", "derivations"]) {
    assert.deepEqual(j[key].map(d => [d.code, d.subject, d.evidenceClass]),
      code && domain === key ? [[code, subject, "schema"]] : []);
  }
  return j;
}

function deletion({ coordinate, base, slot, code, subject, domain, present, lawful, cause }) {
  const plan = ctx.plans.get(coordinate);
  assert(retained(coordinate, ctx));
  const ok = { status: "admissible", codes: [], terms: [] };
  const illegal = { status: "illegal", codes: [code], terms: [] };
  const original = { fixture: base };
  const add = (value, outcome) => ({ base, patch: [{ set: slot, value }], outcome, cause });
  const a = domain === "diagnostics" ? add(present, illegal) : original;
  const b = domain === "diagnostics" ? original : { base, patch: [{ delete: slot }], outcome: ok, cause };
  const c = add(lawful, ok);
  const resolve = side => resolveSide(side, oracle).fixture;
  const [source, absent, control] = [a, b, c].map(resolve);
  const read = f => slot.split(".").reduce((value, key) => value[key], f);
  assert.deepEqual(read(source), present);
  assert.equal(read(absent), undefined);
  assert.deepEqual(read(control), lawful);
  for (const input of [source, control]) {
    const literal = structuredClone(input);
    const path = slot.split(".");
    const key = path.pop();
    delete path.reduce((node, part) => node[part], literal)[key];
    // resolveSide marks patched fixtures. The judge consumes only their payload.
    assert.equal(input.id, input === source && a.fixture ? base : base + "_PATCHED");
    assert.equal(absent.id, b.fixture ? base : base + "_PATCHED");
    assert.deepEqual({ ...literal, id: absent.id }, absent);
  }
  const judgments = [observe(source, code, subject, domain), observe(absent), observe(control)];
  const changed = [source, absent, control].map(f => wouldChange(f, plan));
  assert.deepEqual(changed, [true, false, true]);
  for (const f of [source, absent, control]) assert.equal(canonical(executePlan(f, plan)), canonical(absent));
  const check = (left, right) => {
    const { ok, failures, isolation } = checkWitness({ coordinates: [coordinate], a: left, b: right }, ctx.census, oracle);
    return { ok, failures, isolation };
  };
  const forward = check(a, b);
  const backward = check(b, a);
  const negative = check(c, b);
  assert(forward.ok && backward.ok);
  assert.deepEqual(negative.failures.map(f => f.code), ["SAME_OUTCOME"]);
  const support = readSupport([coordinate], footprint, byId);
  assert.equal(support.cls, "own-refinements");
  assert(support.ratifies);
  const matches = filed.filter(w => w.coordinates.length === 1 && w.coordinates[0] === coordinate);
  const verdict = ctx.verdicts.get(coordinate);
  assert.deepEqual(matches.map(w => [w.a, w.b]), [[a, b]]);
  assert.equal(verdict, "witnessed");
  return { coordinate, verdict, a, b, judgments, changed, forward, backward, negative, support };
}

// Moves change both erasure inputs. They test which result owns a fact,
// independently of the one-sided deletion required for a presence witness.
function exchange(nest, reversed, adjacent, control) {
  const coordinate = nest ? "relation.derivedBy#present" : "field.additivity#present";
  const base = nest ? "FX_PROJECT_DROPS_NEST_LEVEL" : "FX_STOCK_SUM_ALONG_DATE";
  function side(moved) {
    const f = structuredClone(oracle.fixtures.get(base));
    const r = f.structure.relations;
    if (nest) {
      const rule = r.hierarchy.derivedBy;
      delete r.hierarchy.derivedBy;
      r.twin = structuredClone(r.hierarchy);
      r[moved ? "twin" : "hierarchy"].derivedBy = rule;
      if (control) {
        r.flat.fields = structuredClone(r.hierarchy.fields);
        r.flat.derivedBy.keep = Object.keys(r.flat.fields);
      }
      const order = adjacent ? ["sales", "hierarchy", "twin", "flat"] : ["sales", "hierarchy", "flat", "twin"];
      f.structure.relations = Object.fromEntries((reversed ? order.reverse() : order).map(k => [k, r[k]]));
    } else {
      const fields = r.stock.fields;
      const rule = fields.on_hand.additivity;
      delete fields.on_hand.additivity;
      fields.spare = { transformation: "ratio" };
      fields[moved ? "spare" : "on_hand"].additivity = control ? { kind: "additive" } : rule;
      if (reversed) r.stock.fields = Object.fromEntries(Object.entries(fields).reverse());
    }
    const code = control || moved ? null : nest ? "REL_DERIVATION_DISCARDS_MEMBERSHIP" : "REL_ADDITIVITY_SUM_SEMIADDITIVE";
    const judgment = observe(f, code, nest ? "flat" : "stock.on_hand", nest ? "derivations" : "diagnostics");
    assert(wouldChange(f, ctx.plans.get(coordinate)));
    return { judgment, renamed: alphaRename(f, nameBlindMap(f)) };
  }
  const sides = [side(false), side(true)];
  const differences = [...ctx.plans].filter(([id]) => retained(id, ctx))
    .map(([id, plan]) => ({ id, readings: sides.map(s => readCoordinate(s.renamed, plan)) }))
    .filter(d => d.readings[0] !== d.readings[1]);
  const ids = differences.map(d => d.id);
  assert(ids.includes(coordinate));
  if (adjacent) assert.deepEqual(ids, [coordinate]);
  else assert(ids.includes("relation.derivedBy.kind"));
  return { coordinate, reversed, adjacent, control, sides, differences };
}

const deletions = JSON.parse(bytes).cases.map(deletion);
const exchanges = [];
for (const reversed of [false, true]) for (const control of [false, true]) {
  exchanges.push(exchange(false, reversed, true, control), exchange(true, reversed, true, control),
    exchange(true, reversed, false, control));
}
assert.equal(git("rev-parse", "HEAD"), revision);
assert.equal(git("status", "--short"), changes);
console.log(JSON.stringify({ revision, changes, digest, deletions, exchanges }, null, 2));
