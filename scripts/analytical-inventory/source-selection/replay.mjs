import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { loadCensus, loadPlans } from "../../../packages/ds-codegen/src/analytical/census.ts";
import { changedPaths, checkWitness, loadOracle, loadWitnesses, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { executePlan } from "../../../packages/ds-codegen/src/analytical/erasure-plan.ts";
import { canonical } from "../../../packages/ds-codegen/src/analytical/quotient.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");

function predictions(file, expected) {
  const raw = readFileSync(new URL(file, import.meta.url));
  if (createHash("sha256").update(raw).digest("hex") !== expected) throw Error(file + " drift");
  return JSON.parse(raw);
}
const graph = predictions("graph.json", "b49f413ec019397735f3eed60152b52e5b3b74d7497425988299558b56bbca6e");
const project = predictions("project.json", "d70b153d8d1b1b6455fe4dfd9a1c54a09548495c75fc7e3027e90bf0a199f083");
const oracle = loadOracle(), census = loadCensus(), plans = loadPlans();
const ledger = loadWitnesses().witnesses;
const failures = [], trials = [];
function check(label, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) failures.push({ label, actual, expected });
}

function patch(base, edits, cause, [status, code]) {
  return { base, patch: edits, cause, outcome: {
    status, codes: status === "illegal" ? [code] : [], terms: status === "unproven" ? [code] : [],
  } };
}

function compare(id, target, bindings, pair, expected, file) {
  const sides = pair.map((side, i) => {
    const { fixture } = resolveSide(side, oracle);
    const { structure, assertions, evidence } = fixture;
    const input = structure.relations[target].derivedBy.from;
    check(id + " schema", oracle.validate(fixture), []);
    check(id + " input", input, bindings[i]);
    const [status, code, subject, detail] = expected[i];
    const result = judge(structure, assertions, evidence);
    check(id + " judgment", [result.status, result.diagnostics, result.obligations,
      result.derivations.map(d => [d.kind, d.code ?? d.term, d.subject, d.evidenceClass])],
      [status, [], [], code ? [[status === "illegal" ? "diagnostic" : "obligation", code, subject,
        target === "flat" ? "schema" : "instance"]] : []]);
    if (detail) check(id + " direction", result.derivations[0]?.detail, detail);
    const image = executePlan(fixture, plans.get(id));
    check(id + " image schema", oracle.validate(image), []);
    check(id + " erased source", image.structure.relations[target].derivedBy.from,
      target === "flat" ? project.erased : "edges");
    const erased = judge(image.structure, image.assertions, image.evidence);
    return { fixture, result, image, erased };
  });
  const paths = changedPaths(...sides.map(s => s.fixture)).filter(p => p !== ".id");
  check(id + " difference", paths, [".structure.relations." + target + ".derivedBy.from"]);
  check(id + " collision", canonical(sides[0].image), canonical(sides[1].image));
  // The forgotten operand binds to a real source. Its judgment must be the
  // judgment of that source, even when the other relation has contrary rows.
  const survivor = sides[target === "flat" ? 1 : 0];
  for (const side of sides) check(id + " erased judgment", side.erased, survivor.result);
  const same = isDeepStrictEqual(expected[0], expected[1]);
  const verdicts = [0, 1].map(i => {
    const { ok, failures: errors, isolation } = checkWitness({ coordinates: [id], a: pair[i], b: pair[1-i] }, census, oracle);
    check(id + " attribution", [ok, errors.map(f => f.code)], same ? [false, ["SAME_OUTCOME"]] : [true, []]);
    return { ok, errors, isolation };
  });
  const witness = { coordinates: [id], a: pair[0], b: pair[1] };
  trials.push({ witness, sides, paths, verdicts });
  if (file) check(id + " filing", ledger.filter(w => isDeepStrictEqual(w.coordinates, [id]))
    .map(({ coordinates, a, b }) => ({ coordinates, a, b })), [witness]);
}

const base = oracle.fixtures.get(graph.base);
const rows = state => [ "a", "b" ].map((src, i) => ({
  src, dst: ["b", "c"][i], amount: state === "balanced" ? 4 : [10, 7][i],
}));
check("declared edges", base.evidence.rows.edges, rows("leak"));
for (const [index, states] of graph.cases.entries()) {
  const [left, right] = states;
  const common = [{ set: "structure.relations.reserve", value: base.structure.relations.edges }];
  if (left !== "leak") common.push({ set: "evidence.rows.edges", value: rows(left) });
  if (right !== "missing") common.push({ set: "evidence.rows.reserve", value: rows(right) });
  const cause = "CASE_LEAKING_FLOW and CASE_FLOW_CONSERVATION_EDGE_VALUES_UNSEEN. " +
    "Only the selected source supplies the conserved quantity. edges=" + left + ", reserve=" + right + ".";
  const expected = states.map(state => graph.expected[state]);
  compare(graph.coordinate, "routed", ["edges", "reserve"], [
    patch(graph.base, common, cause, expected[0]),
    patch(graph.base, [...common, { set: "structure.relations.routed.derivedBy.from", value: "reserve" }], cause, expected[1]),
  ], expected, index === 0);
}

for (const [index, { base, keep, expected }] of project.cases.entries()) {
  const { sales, hierarchy, flat } = oracle.fixtures.get(base).structure.relations;
  check("same inputs", [sales.grain, sales.fields], [hierarchy.grain, hierarchy.fields]);
  check("levels", hierarchy.derivedBy.levels, ["country", "state"]);
  check("keep", flat.derivedBy.keep, keep);
  compare(project.coordinate, "flat", ["hierarchy", "sales"], [
    { fixture: base },
    patch(base, [{ set: "structure.relations.flat.derivedBy.from", value: "sales" }], project.design, expected[1]),
  ], expected, index === 0);
}
check("revision", git("rev-parse", "HEAD"), revision);
check("changes", git("status", "--short"), changes);
console.log(JSON.stringify({ revision, changes, trials, failures }, null, 2));
if (failures.length) process.exitCode = 1;
