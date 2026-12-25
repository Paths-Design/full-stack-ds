import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { loadCensus, loadPlans } from "../../../packages/ds-codegen/src/analytical/census.ts";
import { checkWitness, loadOracle, loadWitnesses, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { executePlan } from "../../../packages/ds-codegen/src/analytical/erasure-plan.ts";
import { canonical } from "../../../packages/ds-codegen/src/analytical/quotient.ts";
import { censusById, claimedFootprints, readSupport } from "../../../packages/ds-codegen/src/analytical/support.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const raw = readFileSync(new URL("expected.json", import.meta.url));
const digest = createHash("sha256").update(raw).digest("hex");
if (digest !== "c41e84ed1480c74144778892438b7a553ff33a0dfc1530ab2d0676ca281dacac") throw Error("Graph prediction drift");
const e = JSON.parse(raw);
const oracle = loadOracle(), census = loadCensus(), plans = loadPlans();
const footprints = claimedFootprints(), byId = censusById();
const filed = loadWitnesses().witnesses;
const prefix = "relation.derivedBy.graph.";
const operator = "structure.relations.routed.derivedBy.";
const failures = [], trials = [], controls = [];
function check(label, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) failures.push({ label, actual, expected });
}
function patch(status, edits) {
  const outcome = { status, codes: [], terms: [] };
  for (const [kind, name] of e.findings[status]) outcome[kind === "diagnostic" ? "codes" : "terms"].push(name);
  const cause = edits.some(edit => edit.set?.endsWith(".amount"))
    ? "The control balances amount at 4 in and 4 out. Where supplied, other also balances at 4."
    : e.cause;
  return { base: e.base, patch: edits, cause, outcome };
}
function observe(side, want, label) {
  const { fixture } = resolveSide(side, oracle);
  check(label + " schema", oracle.validate(fixture), []);
  const result = judge(fixture.structure, fixture.assertions, fixture.evidence);
  check(label + " status", result.status, want);
  check(label + " assertions", [result.diagnostics, result.obligations], [[], []]);
  check(label + " findings", result.derivations.map(d => [d.kind, d.code ?? d.term, d.subject, d.evidenceClass]), e.findings[want]);
  return { fixture, result };
}
function testPair(id, left, right, refusal) {
  return [[left, right], [right, left]].map(([a, b]) => {
    const { ok, failures: errors, isolation } = checkWitness({ coordinates: [id], a, b }, census, oracle);
    check(id + " admission", [ok, errors.map(f => f.code)], [!refusal, refusal ? [refusal] : []]);
    return { ok, errors, isolation };
  });
}
const other = [
  { set: "structure.relations.edges.fields.other", value: { transformation: "ratio" } },
  ...e.quantities.other.map((value, i) => ({ set: "evidence.rows.edges." + i + ".other", value })),
];
const select = { set: operator + "value", value: "other" };
for (const [suffix, x, y, movement, cls] of e.contrasts) {
  const id = prefix + suffix;
  const incidence = suffix === "value#incidence";
  const a = incidence ? patch(x, other) : { fixture: e.base };
  const b = patch(y, incidence ? [...other, select] : [{ delete: operator + suffix.split("#")[0] }]);
  const sides = [a, b].map((side, index) => {
    const { fixture, result } = observe(side, index ? y : x, id);
    const rows = fixture.evidence.rows.edges;
    check(id + " edges", rows.map(r => [r.src, r.dst]), [["a", "b"], ["b", "c"]]);
    check(id + " amounts", rows.map(r => r.amount), e.quantities.amount);
    if (incidence) check(id + " alternate", rows.map(r => r.other), e.quantities.other);
    const image = executePlan(fixture, plans.get(id));
    return { fixture, result, image, changed: canonical(fixture) !== canonical(image) };
  });
  check(id + " movement", sides.map(s => s.changed), movement);
  check(id + " collision", canonical(sides[0].image), canonical(sides[1].image));
  const support = readSupport([id], footprints, byId);
  check(id + " support", [support.ratifies, support.cls, support.sibling, support.outside], [true, cls, [], []]);
  const verdicts = testPair(id, a, b);
  const witness = { coordinates: [id], a, b };
  trials.push({ witness, sides, support, verdicts });
  const filings = filed.filter(w => isDeepStrictEqual(w.coordinates, [id])).map(({ coordinates, a, b }) => ({ coordinates, a, b }));
  check(id + " filing", filings, [witness]);
}
const incidence = trials[2].witness;
controls.push(testPair(prefix + "value#present", incidence.a, incidence.b, e.controls.twoOccupied));
const balanced = e.quantities.other.map((value, i) => ({ set: "evidence.rows.edges." + i + ".amount", value }));
controls.push(testPair(prefix + "requiresConservation", patch("admissible", balanced),
  patch("admissible", [...balanced, { delete: operator + "requiresConservation" }]), e.controls.balancedWithoutRequirement));
controls.push(testPair(prefix + "value#incidence", patch("admissible", [...other, ...balanced]),
  patch("admissible", [...other, ...balanced, select]), e.controls.bothBalanced));
const swapped = [];
for (const [field, want] of Object.entries(e.controls.swapped)) {
  const f = structuredClone(trials[2].sides[0].fixture);
  for (const row of f.evidence.rows.edges) [row.amount, row.other] = [row.other, row.amount];
  f.structure.relations.routed.derivedBy.value = field;
  check("swapped schema", oracle.validate(f), []);
  const result = judge(f.structure, f.assertions, f.evidence);
  check("swapped " + field, [result.status, result.diagnostics, result.obligations,
    result.derivations.map(d => [d.kind, d.code ?? d.term, d.subject, d.evidenceClass])], [want, [], [], e.findings[want]]);
  swapped.push({ fixture: f, result });
}
check("revision", git("rev-parse", "HEAD"), revision);
check("changes", git("status", "--short"), changes);
console.log(JSON.stringify({ revision, changes, digest, trials, controls, swapped, failures }, null, 2));
if (failures.length) process.exitCode = 1;
