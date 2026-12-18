// Run with tsx from the repository root. --probe exercises proposed stimuli
// before filing. Default mode also requires equality with the filed witnesses.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { loadCensus, loadPlans } from "../../../packages/ds-codegen/src/analytical/census.ts";
import { checkWitness, loadOracle, loadWitnesses, primitiveRatified, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { executeAll, executePlan } from "../../../packages/ds-codegen/src/analytical/erasure-plan.ts";

const expected = JSON.parse(readFileSync(new URL("./expected.json", import.meta.url), "utf8"));
const rows = expected.rows.map(values => Object.fromEntries(expected.fields.map((field, i) => [field, values[i]])));
const oracle = loadOracle();
const census = loadCensus();
const plans = loadPlans();
const check = w => checkWitness(w, census, oracle);
const coordinate = slot => "relation.derivedBy.graph." + slot + "#incidence";
const code = "REL_FLOW_NOT_CONSERVED";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const proposed = process.argv.includes("--probe");
const observations = {};
const sides = {};

// Compute both legs independently for each internal node.
function balances(edges, from, to) {
  const out = {};
  for (const node of new Set(edges.flatMap(r => [r[from], r[to]]))) {
    const legs = [to, from].map(k => edges.filter(r => r[k] === node));
    if (legs.every(leg => leg.length)) out[node] = legs.map(leg => leg.reduce((s, r) => s + r.amount, 0));
  }
  return out;
}

function observe(fixture, expectedStatus, expectedBalances) {
  assert.deepEqual(oracle.validate(fixture), []);
  const { structure, assertions, evidence } = fixture;
  const { edgeFrom, edgeTo } = structure.relations.routed.derivedBy;
  const actual = balances(evidence.rows.edges, edgeFrom, edgeTo);
  assert.deepEqual(actual, expectedBalances);
  const judgment = judge(structure, assertions, evidence);
  assert.equal(judgment.status, expectedStatus);
  const leaks = Object.entries(actual).filter(([, [a, b]]) => a !== b).map(([n]) => [code, "routed." + n]);
  assert.deepEqual(judgment.derivations.map(d => [d.code, d.subject]), leaks);
  // Conservation status alone cannot distinguish a globally reversed graph.
  for (const { subject, detail } of judgment.derivations) {
    const node = subject.slice("routed.".length);
    const [incoming, outgoing] = actual[node];
    assert(detail.startsWith(`flow into ${node} is ${incoming} but flow out is ${outgoing},`), detail);
  }
  return { actual, judgment };
}

for (const [id, from, to, status, ledger] of expected.cases) {
  const side = {
    base: expected.base,
    patch: [
      ...["edges", "routed"].flatMap(rel => ["via_source", "via_target"].map(name => ({
        set: "structure.relations." + rel + ".fields." + name, value: { transformation: "nominal", key: true },
      }))),
      { set: "evidence.rows.edges", value: rows },
      { set: "structure.relations.routed.derivedBy.edgeFrom", value: from },
      { set: "structure.relations.routed.derivedBy.edgeTo", value: to },
    ],
    outcome: { status, codes: status === "illegal" ? [code] : [], terms: [] },
    cause: status === "illegal"
      ? "CASE_LEAKING_FLOW applies at internal node b. Its incoming and outgoing totals differ by three units."
      : "The alternative binding makes b a terminal. Under CASE_LEAKING_FLOW only internal nodes must balance. Node e receives and sends four units.",
  };
  sides[id] = side;
  const fixture = resolveSide(side, oracle).fixture;
  const initial = observe(fixture, status, ledger);
  const hostile = structuredClone(fixture);
  const { edge, amount, subject } = expected.secondLeak;
  hostile.evidence.rows.edges[edge].amount = amount;
  const leak = observe(hostile, "illegal", { ...ledger, e: id === "reverse" ? [amount, 4] : [4, amount] });
  assert(leak.judgment.derivations.some(d => d.subject === subject));
  observations[id] = { initial, leak };
}
const control = structuredClone(resolveSide(sides.original, oracle).fixture);
const reversal = expected.singleEdgeReversal;
const row = control.evidence.rows.edges[reversal.edge];
[row.src, row.dst] = [row.dst, row.src];
observations.reversedEdge = observe(control, reversal.status, reversal.balance);

function permutations(keys) {
  return keys.length ? keys.flatMap(k => permutations(keys.filter(x => x !== k)).map(rest => [k, ...rest])) : [[]];
}
const witnesses = ["edgeFrom", "edgeTo"].map((slot, i) => ({
  coordinates: [coordinate(slot)], a: sides.original, b: sides[i ? "target" : "source"],
  note: "Only " + slot + " changes. All amounts, endpoint columns and the independent balanced interior node are shared.",
}));
if (!proposed) {
  for (const w of witnesses) {
    assert.deepEqual(loadWitnesses().witnesses.filter(x => x.coordinates.length === 1 && x.coordinates[0] === w.coordinates[0]), [w]);
  }
}
const controls = witnesses.map((w, i) => {
  const wrong = check({ ...w, coordinates: witnesses[1 - i].coordinates });
  const reversed = check({ ...w, b: sides.reverse });
  assert.deepEqual(wrong.failures.map(f => f.code), ["NO_COLLISION"]);
  assert.deepEqual(reversed.failures.map(f => f.code), ["SAME_OUTCOME"]);
  return { wrong: wrong.failures, reversed: reversed.failures };
});
const fields = resolveSide(sides.original, oracle).fixture.structure.relations.edges.fields;
const pair = witnesses.map(w => plans.get(w.coordinates[0]));
const measured = permutations(Object.keys(fields)).map(order => {
  const patch = { set: "structure.relations.edges.fields", value: Object.fromEntries(order.map(k => [k, fields[k]])) };
  const reorder = side => ({ ...side, patch: [...side.patch, patch] });
  const singles = witnesses.map((w, i) => {
    const candidate = { ...w, a: reorder(w.a), b: reorder(w.b) };
    const held = check(candidate);
    const endpoints = [held.a, held.b].map(s => {
      const d = executePlan(s.fixture, pair[i]).structure.relations.routed.derivedBy;
      return [d.edgeFrom, d.edgeTo];
    });
    const primitive = held.ok && primitiveRatified([candidate]).has(w.coordinates[0]);
    return { endpoints, primitive, failures: held.failures };
  });
  const both = structuredClone(sides.source);
  both.patch.find(p => p.set.endsWith(".edgeTo")).value = "via_target";
  const joint = check({ coordinates: witnesses.flatMap(w => w.coordinates), a: reorder(sides.original), b: reorder(both), note: "Confluence control" });
  // Independently predict the two listings from the first available distinct name.
  // The images share all other fields, so different endpoint pairs distinguish them.
  const pick = sibling => order.find(name => name !== sibling);
  const images = [joint.a, joint.b].map(({ fixture }) => {
    const { edgeFrom, edgeTo } = fixture.structure.relations.routed.derivedBy;
    const predicted = [[pick(edgeTo), pick(pick(edgeTo))], [pick(pick(edgeFrom)), pick(edgeFrom)]];
    const observed = [pair, [...pair].reverse()].map(list => {
      const d = executeAll(fixture, list).structure.relations.routed.derivedBy;
      return [d.edgeFrom, d.edgeTo];
    });
    assert.deepEqual(observed, predicted);
    return new Set(predicted.map(p => JSON.stringify(p))).size;
  });
  const refused = joint.failures.some(f => f.code === "ERASURE_NOT_CONFLUENT");
  assert.equal(refused, images.some(n => n > 1));
  return { order, singles, images, refused };
});
assert.equal(measured.length, 120);
assert(measured.some(x => x.refused));
const failures = measured.filter(x => x.singles.some(s => !s.primitive || s.endpoints.some(([u, v]) => u === v)));
console.log(JSON.stringify({
  revision: git("rev-parse", "HEAD"), changes: git("status", "--short"), proposed, observations,
  witnesses, controls, measured, failedOrders: failures.length, jointRefusals: measured.filter(x => x.refused).length,
}, null, 2));
assert.equal(failures.length, 0);
