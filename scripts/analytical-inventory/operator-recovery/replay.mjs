import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { Derivation, Fixture } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { canonicalJudgment, codesOf, termsOf } from "../../../packages/ds-codegen/src/analytical/judgment.ts";
import { loadOracle, outcomeFrom } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { loadClosures } from "../../../packages/ds-codegen/src/analytical/closure.ts";
import { nameBlindMap } from "../../../packages/ds-codegen/src/analytical/quotient.ts";
import { alphaRename } from "../../../packages/ds-codegen/src/analytical/alpha-rename.ts";
import { checkSeparation, loadQuotientContext, readCoordinate, retained } from "../../../packages/ds-codegen/src/analytical/final-quotient.ts";

function frozen(name, digest) {
  const bytes = readFileSync(new URL(name, import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
  return JSON.parse(bytes);
}

const expected = frozen("operator-predictions.json", "42a76a1fe4a149f56034c849db699cc549614b6299c529ac6b3281f82c5229c5");
const roles = frozen("argument-predictions.json", "0bd39deee4598a60ea76687f5f0a8181a3cff0821366e908fdff98a3e9672145");
const subjects = frozen("subjects.json", "6428bd6b3ef20a3fd4d2fcba04fcbfe3cfcfe9d3cdc09c86b4fbb070c8ffd568");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const report = { revision: git("rev-parse", "HEAD"), changes: git("status", "--short"), signatures: {}, exchanges: {}, corpus: [], subtotals: {} };
const oracle = loadOracle();
const ctx = loadQuotientContext("REL-VIEW-ALGEBRA-01", oracle);
const closures = loadClosures().closures;
const kinds = Derivation.options.map(option => option.shape.kind.value);
const contrast = ctx.plans.get("relation.derivedBy.kind:bin~normalize");
assert.equal(ctx.verdicts.get(contrast.id), "witnessed");
const serialize = value => JSON.parse(JSON.stringify(value));
const evaluate = f => judge(f.structure, f.assertions, f.evidence);
const argumentsOf = ({ kind: _kind, ...args }) => args;

// The trials retain the names and presence of all arguments. Trying the
// declared alternatives is a measurement of this encoding, not a new parser.
function possible(args) {
  assert(!Object.hasOwn(args, "kind"));
  return kinds.filter(kind => Derivation.safeParse({ ...args, kind }).success);
}

function encode(body) {
  const args = argumentsOf(body);
  if (possible(args).length === 1) return { args };
  const bit = readCoordinate({ structure: { relations: { only: { derivedBy: body } } } }, contrast);
  return { args, bit };
}

function recover({ args, bit }) {
  const candidates = possible(args);
  if (candidates.length === 1 && bit === undefined) return { ...args, kind: candidates[0] };
  if (candidates.length !== 2 || !["from", "into"].includes(bit)) return null;
  const { from, into } = contrast.operation;
  if (!candidates.includes(from) || !candidates.includes(into)) return null;
  return { ...args, kind: contrast.operation[bit] };
}

function roundTrip(f) {
  const encoded = {};
  const rebuilt = structuredClone(f);
  for (const [name, relation] of Object.entries(rebuilt.structure.relations)) {
    if (!relation.derivedBy) continue;
    encoded[name] = encode(relation.derivedBy);
    delete relation.derivedBy;
  }
  for (const [name, wire] of Object.entries(serialize(encoded)).reverse()) {
    rebuilt.structure.relations[name].derivedBy = recover(wire);
  }
  assert.deepEqual(rebuilt, f);
  const judgment = evaluate(rebuilt);
  assert.equal(canonicalJudgment(judgment), canonicalJudgment(evaluate(f)));
  return { encoded, judgment };
}

const key = { transformation: "nominal", key: true };
const qty = { transformation: "ratio", additivity: { kind: "additive" } };
const base = { grain: ["id"], fields: { id: key, zone: key, site: key, qty } };
const bin = { kind: "bin", from: "base", field: "qty" };
const bodies = {
  ...Object.fromEntries(roles.variants.map(body => [body.kind, body])),
  "aggregate-to-grain": { kind: "aggregate-to-grain", from: "base", toGrain: ["id"] },
  join: { kind: "join", from: "base", with: "other", cardinality: "one-to-one" },
  project: { kind: "project", from: "base", keep: Object.keys(base.fields) },
  graph: { kind: "graph", from: "base", edgeFrom: "zone", edgeTo: "site" },
  bin, closedBin: { ...bin, closure: "left-closed" }, normalize: { ...bin, kind: "normalize" },
};
assert.deepEqual([...new Set(Object.values(bodies).map(b => b.kind))].sort(), [...kinds].sort());
for (const [name, body] of Object.entries(bodies)) {
  const wire = serialize(encode(body));
  const candidates = possible(wire.args);
  assert.deepEqual(candidates, expected.signature[name]);
  assert.deepEqual(recover(wire), body);
  report.signatures[name] = { wire, candidates };
}
const reversed = { ...bodies.graph, edgeFrom: "site", edgeTo: "zone" };
assert.deepEqual(recover(serialize(encode(reversed))), reversed);
for (const args of [{ from: "base", edgeTo: "site" }, { from: "base", edgeTo: "site", keep: ["id"] }, argumentsOf(bin)]) {
  assert.equal(recover({ args }), null);
}
for (const f of oracle.fixtures.values()) {
  if (Object.values(f.structure.relations).some(r => r.derivedBy)) report.corpus.push({ id: f.id, ...roundTrip(f) });
}
assert(report.corpus.length > 0);

const readers = ["graph.edgeFrom#incidence", "graph.edgeTo#incidence", "nest.levels#order"].map(name => {
  const plan = ctx.plans.get("relation.derivedBy." + name);
  assert.equal(ctx.verdicts.get(plan.id), "witnessed");
  return plan;
});
const tokens = f => readers.map(plan => readCoordinate(f, plan));
const diagnostics = j => j.derivations.map(d => [d.subject, d.code]);
function fixture(relations, id, op, field) {
  const f = Fixture.parse({ id, structure: { relations },
    assertions: [{ kind: "aggregate", op, relation: "base", field }] });
  assert.deepEqual(oracle.validate(f), []);
  return f;
}

function exchange(names, order, operators, keepZone, graph = bodies.graph) {
  const keep = Object.keys(base.fields).filter(k => keepZone || k !== "zone");
  const relations = { base };
  for (const i of order) {
    const derivedBy = operators[i] === "graph" ? graph : bodies[operators[i]];
    relations[names[i]] = { ...base, derivedBy };
  }
  relations.flat = { grain: ["id"], fields: Object.fromEntries(keep.map(k => [k, base.fields[k]])),
    derivedBy: { kind: "project", from: names[0], keep } };
  const f = fixture(relations, "FX_OPERATOR_EXCHANGE", "min", "qty");
  const result = roundTrip(f);
  const masked = structuredClone(f);
  for (const r of Object.values(masked.structure.relations)) if (r.derivedBy) delete r.derivedBy.kind;
  const payload = names.map(n => masked.structure.relations[n].derivedBy);
  return { ...result, tagged: tokens(f), masked: tokens(masked), payload };
}
for (const [name, { left, right, first, reverse }] of Object.entries(expected.swap)) {
  const closure = closures.find(c => c.carrier === "relation.derivedBy.kind:" + left + "~" + right);
  const forget = payload => {
    const copy = structuredClone(payload);
    for (const body of copy) for (const step of closure.normalization) delete body[step.field];
    return copy;
  };
  const trials = report.exchanges[name] = [];
  for (const names of [["red", "blue"], ["zulu", "alpha"]]) for (const order of [[0, 1], [1, 0]]) {
    const a = exchange(names, order, [left, right], false);
    const b = exchange(names, order, [right, left], false);
    assert.deepEqual(diagnostics(a.judgment), first);
    assert.deepEqual(diagnostics(b.judgment), reverse);
    assert.equal(a.judgment.status, first.length ? "illegal" : "admissible");
    assert.equal(b.judgment.status, "admissible");
    assert.equal(exchange(names, order, [left, right], true).judgment.status, "admissible");
    const different = (x, y) => JSON.stringify(x) !== JSON.stringify(y);
    const measured = {
      taggedReadersSeparate: different(a.tagged, b.tagged), maskedReadersSeparate: different(a.masked, b.masked),
      payloadSeparates: different(a.payload, b.payload), afterForget: different(forget(a.payload), forget(b.payload)),
    };
    assert.deepEqual(measured, expected.predicted[name]);
    const nestOrder = left === "nest" ? "1,0" : "";
    const flipped = exchange(names, order, [left, right], false, reversed);
    for (const trial of [a, b]) {
      assert.deepEqual(trial.tagged, ['"zone"', '"site"', nestOrder]);
      assert.deepEqual(trial.masked, ["", "", ""]);
    }
    assert.deepEqual(flipped.tagged, ['"site"', '"zone"', nestOrder]);
    assert.deepEqual(diagnostics(flipped.judgment), first);
    trials.push({ names, order, measured, a, b, flipped });
  }
}
report.control = [["bin", "normalize"], ["normalize", "bin"]].map(pair => exchange(["red", "blue"], [0, 1], pair, false));
assert.deepEqual(report.control.map(x => diagnostics(x.judgment)), [
  [["red.qty", "REL_BIN_CLOSURE_UNDECLARED"]], [["blue.qty", "REL_BIN_CLOSURE_UNDECLARED"]],
]);

// Match the production retained-set filter. Reducing the set is a sensitivity
// control only. Neither the context nor a ledger receives a new verdict.
const live = new Set(ctx.live);
for (const [id, verdict] of ctx.verdicts) {
  if (verdict === "unresolved" || verdict === "required-derived-vocabulary") live.delete(id);
}
const reduced = { ...ctx, live };
const observe = (f, basis) => JSON.stringify([...ctx.plans].filter(([id]) => retained(id, basis))
  .map(([, plan]) => readCoordinate(f, plan)));
const distinct = values => new Set(values.map(v => JSON.stringify(v))).size;

function subtotal(ops, mode) {
  const source = { grain: ["zone", "site"], fields: { zone: key, site: key } };
  const relations = { base: source };
  roles.slots.forEach((slot, i) => { relations[slot] = { ...source, derivedBy: ops[i] }; });
  const axis = mode === "control" ? "zone" : "site";
  for (const slot of mode === "one" ? roles.slots.slice(0, 1) : roles.slots) {
    relations["sum_" + slot] = { grain: [axis], fields: { [axis]: key },
      derivedBy: { kind: "aggregate-to-grain", from: slot, toGrain: [axis] } };
  }
  const f = fixture(relations, "FX_ARGUMENT_SWAP", "count", "zone");
  const map = nameBlindMap(f);
  const renamed = alphaRename(f, map);
  const nest = roles.slots[ops.findIndex(op => op.kind === "nest")];
  const fails = mode === "all" || (mode === "one" && nest === roles.slots[0]);
  const code = "REL_GRAIN_SUBTOTAL_MISMATCH";
  const subject = "sum_" + nest;
  const { judgment } = roundTrip(f);
  assert.deepEqual(diagnostics(judgment), fails ? [[subject, code]] : []);
  const j = evaluate(renamed);
  assert.deepEqual(diagnostics(j), fails ? [[map[subject], code]] : []);
  const outcome = outcomeFrom(j.status, codesOf(j), termsOf(j));
  for (const [result, owner] of [[judgment, subject], [j, map[subject]]]) {
    assert.equal(result.status, fails ? "illegal" : "admissible");
    assert.deepEqual(result.diagnostics, []);
    assert.deepEqual(result.obligations, []);
    const canonical = JSON.parse(canonicalJudgment(result));
    assert.deepEqual(canonical.derivations.map(row => row.slice(0, 3)), fails ? [["diagnostic", code, owner]] : []);
    assert.deepEqual(outcomeFrom(result.status, codesOf(result), termsOf(result)),
      outcomeFrom(fails ? "illegal" : "admissible", fails ? [code] : []));
  }
  const named = ops.map(argumentsOf);
  const aliases = { toGrain: "a", levels: "b", keep: "c", from: "d" };
  const renamedRoles = named.map(args => Object.fromEntries(Object.entries(args).map(([k, v]) => [aliases[k], v])));
  const roleFree = named.map(args => [args.from, ...Object.entries(args).filter(([k]) => k !== "from").map(([, v]) => v)]);
  return {
    id: ops.map(o => o.kind).join("/"), renamed, outcome, named, renamedRoles, roleFree,
    bin: readCoordinate(renamed, contrast), full: observe(renamed, ctx), reduced: observe(renamed, reduced),
    subject: fails ? subject : null, canonical: JSON.parse(canonicalJudgment(j)),
  };
}

for (const mode of ["all", "one", "control"]) {
  const cases = [];
  for (const a of roles.variants) for (const b of roles.variants) {
    if (a !== b) cases.push(subtotal([a, b, roles.variants.find(c => c !== a && c !== b)], mode));
  }
  const coarse = checkSeparation({ ...ctx, specimens: cases });
  const smaller = checkSeparation({ ...reduced, specimens: cases });
  const pairs = cases.flatMap((a, i) => cases.slice(i + 1).filter(b => a.subject !== b.subject).map(b => ({
    a: a.id, b: b.id, lostOnReducedBasis: a.reduced === b.reduced, lostOnFullBasis: a.full === b.full,
  })));
  const measured = {
    differentOutcomes: coarse.differingPairs, differentSubjects: pairs.length,
    lostOnReducedBasis: pairs.filter(p => p.lostOnReducedBasis).length,
    lostOnFullBasis: pairs.filter(p => p.lostOnFullBasis).length,
  };
  assert.deepEqual(measured, subjects[mode]);
  assert.equal(coarse.collapsed.length, 0);
  assert.equal(smaller.collapsed.length, measured.differentOutcomes);
  if (mode === "all") {
    const count = key => distinct(cases.map(c => c[key]));
    report.roles = {
      permutations: cases.length, namedEncodings: count("named"), roleFreeEncodings: count("roleFree"),
      namedAfterUniformRename: count("renamedRoles"), binNormalizeContrastEncodings: count("bin"),
      witnessedOnlyEncodings: count("reduced"), downstreamClasses: count("subject"),
    };
    assert.deepEqual(report.roles, roles.expected);
  }
  report.subtotals[mode] = { measured, coarse, smaller, pairs,
    cases: cases.map(({ id, outcome, canonical, subject, named, roleFree }) => ({ id, outcome, canonical, subject, named, roleFree })) };
}
assert.equal(git("rev-parse", "HEAD"), report.revision);
assert.equal(git("status", "--short"), report.changes);
console.log(JSON.stringify(report, null, 2));
