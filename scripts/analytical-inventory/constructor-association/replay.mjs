import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Derivation, Fixture } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { canonicalJudgment, codesOf, termsOf } from "../../../packages/ds-codegen/src/analytical/judgment.ts";
import { loadOracle } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { alphaRename } from "../../../packages/ds-codegen/src/analytical/alpha-rename.ts";
import { nameBlindMap } from "../../../packages/ds-codegen/src/analytical/quotient.ts";
import { checkSeparation, loadQuotientContext, readCoordinate, retained } from "../../../packages/ds-codegen/src/analytical/final-quotient.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const digests = {};
function frozen(name, expected) {
  const bytes = readFileSync(new URL(name, import.meta.url));
  digests[name] = createHash("sha256").update(bytes).digest("hex");
  if (digests[name] !== expected) throw Error(name + " prediction drift");
  return JSON.parse(bytes);
}
const pair = frozen("expected.json", "24ef5af4c97eb78bb9f32e66283e6dc65e9492f30b3e19234dd233a3993ee1a3");
const { pairCoarse, holdout } = frozen("holdout.json", "eab745ebadce0ee87bcd1c59da1287e559c9acb1db4438d20d94d050997e7e7b");
const oracle = loadOracle();
const ctx = loadQuotientContext("REL-VIEW-ALGEBRA-01", oracle);
const disputed = "relation.derivedBy.kind:aggregate-to-grain~project";
const contrast = "relation.derivedBy.kind:bin~normalize";
const live = [...ctx.plans.keys()].filter(id => retained(id, ctx));
const arms = {
  live,
  withoutPair: live.filter(id => id !== disputed),
  reduced: live.filter(id => !["unresolved", "required-derived-vocabulary"].includes(ctx.verdicts.get(id))),
};
const corpus = Object.fromEntries(Object.entries(arms).map(([name, ids]) =>
  [name, checkSeparation({ ...ctx, live: new Set(ids) })]));
const failures = [], trials = [], forecastMisses = [];
function check(label, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) failures.push({ label, actual, expected });
}
for (const [name, report] of Object.entries(corpus)) {
  check(name + " separation", report.collapsed, []);
  check(name + " nonempty comparison", report.differingPairs > 0, true);
}
check("disputed coordinate included", live.includes(disputed), true);
check("known contrast retained", arms.reduced.includes(contrast), true);

const kinds = Derivation.options.map(option => option.shape.kind.value);
// Every alternative sees exactly the same untagged payload. No result name,
// declaration position, grain, output fields or locator enters this choice.
function recover(args) {
  if (Object.hasOwn(args, "kind")) return null;
  const matches = kinds.filter(kind => Derivation.safeParse({ ...args, kind }).success);
  return matches.length === 1 ? { ...args, kind: matches[0] } : null;
}
function transport(fixture) {
  const wire = structuredClone(fixture);
  for (const r of Object.values(wire.structure.relations)) if (r.derivedBy) delete r.derivedBy.kind;
  return JSON.parse(JSON.stringify(wire));
}
function decode(wire) {
  const f = structuredClone(wire);
  for (const r of Object.values(f.structure.relations).reverse()) {
    if (!r.derivedBy) continue;
    r.derivedBy = recover(r.derivedBy);
    if (!r.derivedBy) return null;
  }
  return f;
}
const controls = {
  absent: { from: "hierarchy" },
  mixed: { from: "hierarchy", keep: ["zone"], toGrain: ["zone"] },
  tagged: { kind: "project", from: "hierarchy", keep: ["zone"] },
  ambiguous: { from: "hierarchy", field: "qty" },
};
const decisions = Object.fromEntries(Object.entries(controls).map(([name, args]) => [name, recover(args)]));
for (const [name, decision] of Object.entries(decisions)) check(name, decision, null);
check("genuinely ambiguous", kinds.filter(kind =>
  Derivation.safeParse({ ...controls.ambiguous, kind }).success).sort(), ["bin", "normalize"]);

const run = f => judge(f.structure, f.assertions, f.evidence);
const signature = j => j.derivations.map(d => [d.subject, d.code, d.evidenceClass]).sort();
const count = values => new Set(values.map(v => JSON.stringify(v))).size;
const key = { key: true, transformation: "nominal" };
function build(levels, names, order, rule, ops) {
  const base = { grain: rule.list, fields: { ...Object.fromEntries(levels.map(k => [k, key])), qty: { transformation: "ratio" } } };
  const relations = { base, hierarchy: { ...base, derivedBy: { kind: "nest", from: "base", levels } } };
  for (const i of order) {
    const kind = ops[i];
    const role = kind === "project" ? "keep" : "toGrain";
    relations[names[i]] = {
      grain: rule.list, fields: Object.fromEntries(rule.list.map(k => [k, key])),
      derivedBy: { kind, from: "hierarchy", [role]: rule.list },
    };
  }
  return Fixture.parse({ id: "FX_ROLE_EXCHANGE", structure: { relations },
    assertions: [{ kind: "aggregate", op: "min", relation: "base", field: "qty" }] });
}

function sample(levels, names, order, rule, ops) {
  const f = build(levels, names, order, rule, ops);
  const expected = assignment => assignment.flatMap((op, i) =>
    rule[op] ? [[names[i], rule[op], "schema"]] : []).sort();
  const label = [rule.name, names, order, ops].join(" / ");
  function observe(input, assignment, arm) {
    check(label + arm + " schema", oracle.validate(input), []);
    const result = run(input);
    const want = expected(assignment);
    check(label + arm, [result.status, result.diagnostics, result.obligations, signature(result)],
      [want.length ? "illegal" : "admissible", [], [], want]);
    return result;
  }
  const result = observe(f, ops, " original");
  const wire = transport(f);
  const restored = decode(wire);
  check(label + " restored", restored, f);
  if (!restored) throw Error("No unique decoding for " + label);
  const rebuilt = observe(restored, ops, " restored");
  check(label + " canonical judgment", canonicalJudgment(rebuilt), canonicalJudgment(result));

  // Rotate only owner associations. The operands and their multiset stay fixed.
  const moved = structuredClone(wire);
  names.forEach((name, i) => {
    moved.structure.relations[name].derivedBy = wire.structure.relations[names[(i + 1) % names.length]].derivedBy;
  });
  const rotated = observe(decode(moved), [...ops.slice(1), ops[0]], " rotated");
  const anonymous = structuredClone(wire);
  for (const name of names) {
    const r = anonymous.structure.relations[name];
    const { from, keep, toGrain } = r.derivedBy;
    r.derivedBy = { from, list: keep ?? toGrain };
  }
  check(label + " role-free refusal", decode(anonymous), null);

  // Only the sensitivity comparison uses branch-selected readings.
  const renamed = alphaRename(f, nameBlindMap(f));
  const readings = Object.fromEntries(live.map(id => [id, readCoordinate(renamed, ctx.plans.get(id))]));
  const coarse = { status: result.status, codes: codesOf(result), terms: termsOf(result) };
  const codes = [...new Set(ops.map(op => rule[op]).filter(Boolean))].sort();
  check(label + " exact outcome", coarse, {
    status: codes.length ? "illegal" : "admissible", codes, terms: [],
  });
  return { ops, wire, anonymous, result, rebuilt, rotated, readings,
    coarse };
}

function exercise(levels, names, order, rule, assignments, expected) {
  const samples = assignments.map(ops => sample(levels, names, order, rule, ops));
  const readings = {};
  for (const [arm, ids] of Object.entries(arms)) {
    const groups = new Map();
    for (const s of samples) {
      const token = JSON.stringify(ids.map(id => s.readings[id]));
      if (!groups.has(token)) groups.set(token, []);
      groups.get(token).push(s.ops);
    }
    readings[arm] = [...groups.values()];
  }
  const summary = {
    namedStates: count(samples.map(s => s.wire)),
    anonymousStates: count(samples.map(s => s.anonymous)),
    subjectClasses: count(samples.map(s => signature(s.result))),
    coarseClasses: count(samples.map(s => s.coarse)),
    liveStates: readings.live.length,
    withoutPairStates: readings.withoutPair.length,
    reducedStates: readings.reduced.length,
    contrastStates: count(samples.map(s => s.readings[contrast])),
  };
  const label = [rule.name, names, order].join(" / ");
  for (const [k, value] of Object.entries(expected)) check(label + " " + k, summary[k], value);
  check(label + " complete product", count(assignments), 2 ** names.length);
  check(label + " reduced groups", readings.reduced.length, names.length + 1);
  const changed = live.filter(id => count(samples.map(s => s.readings[id])) > 1);
  // Exact assignment equivalence within a group is stronger than a state count.
  for (const group of readings.reduced) {
    check(label + " multiplicities", count(group.map(ops => [...ops].sort())), 1);
  }
  if (names.length === 2) {
    const separates = ids => ids.some(id => samples[0].readings[id] !== samples[1].readings[id]);
    check(label + " original", separates(arms.live), pair.predictions.liveExchangeDistinct);
    check(label + " pair withheld", separates(arms.withoutPair), pair.predictions.withoutPairExchangeDistinct);
    check(label + " reduced", separates(arms.reduced), pair.predictions.witnessedOnlyExchangeDistinct);
    const forecast = pair.predictions.coarseClasses[pair.cases.indexOf(rule)];
    if (summary.coarseClasses !== forecast) forecastMisses.push({ label, forecast, observed: summary.coarseClasses });
  } else {
    check(label + " largest group", Math.max(...readings.reduced.map(g => g.length)), holdout.maxLostWithinOneMultiset);
  }
  trials.push({ name: rule.name, names, order, summary, readings, changed,
    samples: samples.map(s => ({ ...s, readings: Object.fromEntries(changed.map(id => [id, s.readings[id]])) })) });
}

for (const [i, rule] of pair.cases.entries()) {
  for (const names of pair.outputs) for (const order of pair.declarations) {
    exercise(pair.levels, names, order, rule, pair.assignments, {
      namedStates: pair.predictions.namedStates,
      anonymousStates: pair.predictions.anonymousStates,
      contrastStates: pair.predictions.survivingDirectContrastStates,
      subjectClasses: pair.predictions.subjectClasses[i],
      coarseClasses: pairCoarse[i],
    });
  }
}
const assignments = Array.from({ length: 2 ** holdout.outputs.length }, (_, mask) =>
  holdout.outputs.map((_, i) => (mask & (1 << i)) ? "project" : "aggregate-to-grain"));
for (const rule of holdout.cases) for (const order of holdout.orders) {
  exercise(holdout.levels, holdout.outputs, order, rule, assignments, {
    namedStates: holdout.namedStates,
    anonymousStates: holdout.anonymousStates,
    subjectClasses: rule.subjectClasses,
    coarseClasses: rule.coarseClasses,
    liveStates: holdout.liveStates,
    withoutPairStates: holdout.withoutPairStates,
    reducedStates: holdout.expectedReducedStates,
  });
}
const acrossOrders = [];
for (const [rule, names, orders] of [
  [pair.cases.find(r => r.name === "prefix"), pair.outputs[0], pair.declarations],
  [holdout.cases.find(r => r.name === "interior"), holdout.outputs, holdout.orders],
]) {
  const examples = orders.map(order => {
    const ops = names.map(() => "aggregate-to-grain");
    const owner = names[order[0]];
    ops[order[0]] = "project";
    const s = sample(names.length === 2 ? pair.levels : holdout.levels, names, order, rule, ops);
    const map = nameBlindMap(s.wire);
    return { order, owner, map, signature: signature(s.rebuilt), readings: s.readings };
  });
  const [first, second] = examples;
  check(rule.name + " distinct owners", first.owner !== second.owner, true);
  check(rule.name + " distinct judgments", count(examples.map(s => s.signature)), 2);
  check(rule.name + " identical positional readings", first.readings, second.readings);
  check(rule.name + " positional owner", first.map[first.owner], second.map[second.owner]);
  acrossOrders.push({ name: rule.name, examples });
}
const identity = { revision, changes, endRevision: git("rev-parse", "HEAD"), endChanges: git("status", "--short") };
console.log(JSON.stringify({ identity, digests, corpus, forecastMisses, trials, acrossOrders, controls, decisions, failures }, null, 2));
if (failures.length) process.exitCode = 1;
