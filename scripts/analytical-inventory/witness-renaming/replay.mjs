import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const identity = () => ({ revision: git("rev-parse", "HEAD"), changes: git("status", "--short") });
const start = identity();
const raw = readFileSync(new URL("expected.json", import.meta.url));
const digest = createHash("sha256").update(raw).digest("hex");
if (digest !== "a8fa70e355e1d922953efe3a62c8c8478da7072e0118639cf13fa64d7432c9e2") throw Error("forecast drift");
const spec = JSON.parse(raw);
const load = (name) => import(resolve("packages/ds-codegen/src/analytical/" + name + ".ts"));
const { checkWitness, loadOracle, resolveSide } = await load("necessity");
const { loadCensus, loadPlans } = await load("census");
const { alphaRename, renameSubject } = await load("alpha-rename");
const { canonical, collides } = await load("quotient");
const { executePlan } = await load("erasure-plan");
const { judge } = await load("engines");
const { canonicalJudgment, codesOf, termsOf } = await load("judgment");
const { Fixture } = await load("relation-model");
const oracle = loadOracle(),
  census = loadCensus(),
  plans = loadPlans();
const { levels, owners: results, causes } = spec;
const fields = (keys) => Object.fromEntries(keys.map((k) => [k, { key: true, transformation: "nominal" }]));
function side(kind, owner, order, mirror, row) {
  const base = { grain: levels, fields: { ...fields(levels), qty: { transformation: "ratio" } } };
  const relations = { base, hierarchy: { ...base, derivedBy: { kind: "nest", from: "base", levels } } };
  for (const id of order) {
    const list = id === owner ? row[1] : levels;
    const derivedBy = { kind, from: "hierarchy" };
    if (list !== null) derivedBy[kind === "project" ? "keep" : "toGrain"] = list;
    relations[id] = { fields: fields(mirror), grain: mirror, derivedBy };
  }
  const reason = row[kind === "project" ? 2 : 3];
  return {
    base: spec.base,
    patch: [
      { set: "structure", value: { relations } },
      { set: "assertions", value: [{ kind: "aggregate", op: "min", field: "qty", relation: "base" }] },
    ],
    outcome: {
      status: reason === "ok" ? "admissible" : "illegal",
      codes: reason === "ok" ? [] : [causes[reason]],
      terms: [],
    },
    cause: "Frozen " + row[0] + " on " + owner + " under " + kind,
  };
}
const trials = [],
  failures = [],
  witnesses = [];
const check = (label, actual, expected) => {
  if (!equal(actual, expected)) failures.push({ label, actual, expected });
};
for (const kind of ["project", "aggregate-to-grain"])
  for (const owner of results)
    for (const order of [results, [...results].reverse()])
      for (const [m, mirror] of spec.mirrors.entries())
        for (const row of spec.rows) {
          const [name, list, p, a, cut, bind] = row;
          const id = [kind, owner, order[0], m, name].join("/");
          const project = kind === "project",
            sibling = results.find((o) => o !== owner),
            operand = project ? "keep" : "toGrain";
          const coord = "relation.derivedBy." + kind + "." + operand + "#";
          const submitted = project ? p : a;
          const input = side(kind, owner, order, mirror, row);
          const f = resolveSide(input, oracle).fixture;
          const trial = { id, kind, owner, order, mirror, name, input: f };
          trials.push(trial);
          const errors = oracle.validate(f),
            parsed = Fixture.safeParse(f);
          check(
            id + " schema",
            [errors.length === 0, parsed.success],
            [submitted !== "reject", submitted !== "reject"],
          );
          if (!parsed.success || errors.length) {
            trial.rejection = { errors, issues: parsed.error?.issues };
            check(
              id + " rejection owner",
              parsed.error?.issues.some(
                (i) => i.path.join(".") === "structure.relations." + owner + ".derivedBy." + operand,
              ),
              true,
            );
            continue;
          }
          const mirrorOutcome = project || !m ? "ok" : "subtotal";
          function observe(x, arm, primary, other) {
            check(id + " " + arm + " image schema", oracle.validate(x), []);
            const result = judge(x.structure, x.assertions, x.evidence);
            const wanted = [
              [owner, primary],
              [sibling, other],
            ]
              .filter(([_, reason]) => reason !== "ok")
              .map(([o, reason]) => [o, causes[reason], "schema"])
              .sort();
            const signature = result.derivations.map((d) => [d.subject, d.code, d.evidenceClass]).sort();
            check(
              id + " " + arm,
              [result.status, signature, result.obligations, result.diagnostics, codesOf(result), termsOf(result)],
              [
                wanted.length ? "illegal" : "admissible",
                wanted,
                [],
                [],
                [...new Set(wanted.map((v) => v[1]))].sort(),
                [],
              ],
            );
            return {
              signature,
              canonical: JSON.parse(canonicalJudgment(result)),
              operands: Object.fromEntries(results.map((o) => [o, x.structure.relations[o].derivedBy[operand]])),
            };
          }
          trial.original = observe(f, "original", submitted, "ok");
          trial.arity = observe(
            executePlan(f, plans.get(coord + "arity")),
            "arity",
            cut === "same" ? submitted : cut === "rotated" ? (project ? "ok" : "subtotal") : cut,
            "ok",
          );
          trial.incidence = observe(
            executePlan(f, plans.get(coord + "incidence")),
            "incidence",
            bind === "mirror" ? mirrorOutcome : bind,
            mirrorOutcome,
          );
          if (owner === results[0] && order === results && name !== "correct") {
            for (const facet of name === "permutation"
              ? ["order", "incidence"]
              : [name === "short" || name === "surplus" || name === "extraFirst" ? "arity" : "incidence"]) {
              const w = {
                coordinates: [coord + facet],
                a: side(
                  kind,
                  owner,
                  order,
                  mirror,
                  spec.rows.find((r) => r[0] === "correct"),
                ),
                b: input,
              };
              const { ok, failures: reasons, isolation } = checkWitness(w, census, oracle);
              witnesses.push({ id, facet, ok, reasons, isolation });
              if (!project && name === "permutation" && facet === "incidence")
                check(
                  id + " attribution",
                  reasons.map((r) => r.code),
                  ["DIFFERENCE_MISATTRIBUTED"],
                );
              check(id + " " + facet + " witness", ok, !project && name === "permutation" && facet === "order");
              if (submitted === "type")
                check(
                  id + " " + facet + " pool",
                  reasons.some((r) => r.code === "OUTCOME_NOT_CORPUS_SUPPLIED"),
                  true,
                );
            }
          }
        }
const judged = trials.filter((t) => t.original);
const count = (fn) => judged.filter(fn).length;
const summary = {
  trials: trials.length,
  rejected: trials.length - judged.length,
  judged: judged.length,
  collateral: count((t) => t.incidence.signature.some(([o]) => o !== t.owner)),
  correctToWrong: count((t) => t.name === "correct" && t.incidence.signature.length),
  wrongToCorrect: count(
    (t) => t.name === "permutation" && t.original.signature.length && !t.incidence.signature.length,
  ),
};
check("summary", summary, spec.expected);

// Cross the names on the two sides independently. Keeping them alike
// cannot expose attribution based on raw paths or lexical sort order.
function renameExperiment(submittedTrials) {
  const bytes = readFileSync(new URL("rename-expect.json", import.meta.url));
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "76aa65a9e16417575130952cdc388b0afe329c8759351c7b616497dc52b6b689",
  );
  const exp = JSON.parse(bytes);

  const oracle = loadOracle(),
    census = loadCensus();
  const sources = exp.sources.map((id) => submittedTrials.find((t) => t.id === id).input);
  const owners = { orchard: "garden", quay: "port" },
    fields = { ward: "municipality", district: "region", block: "lot" };
  const maps = { identity: {}, owners, fields, both: { ...owners, ...fields } };
  function side(i, key) {
    const f = alphaRename(sources[i], maps[key]);
    assert.equal(canonical(f), canonical(sources[i]));
    const s = {
      base: exp.base,
      patch: [
        { set: "structure", value: f.structure },
        { set: "assertions", value: f.assertions },
      ],
      cause: "Only permutation differs for the nested subtotal on the first result, aliases are immaterial",
      outcome: {
        status: i ? "illegal" : "admissible",
        codes: i ? ["REL_GRAIN_SUBTOTAL_MISMATCH"] : [],
        terms: [],
      },
    };
    const actual = resolveSide(s, oracle).fixture;
    assert.deepEqual(oracle.validate(actual), []);
    const j = judge(actual.structure, actual.assertions, actual.evidence);
    assert.equal(j.status, s.outcome.status);
    assert.deepEqual(
      j.derivations.map((d) => [d.subject, d.code]),
      i ? [[maps[key].orchard ?? "orchard", s.outcome.codes[0]]] : [],
    );
    return s;
  }
  const trials = [];
  for (const left of exp.maps)
    for (const right of exp.maps) {
      const a = side(0, left),
        b = side(1, right);
      const run = (facet) => {
        const { ok, failures, isolation } = checkWitness(
          { coordinates: ["relation.derivedBy.aggregate-to-grain.toGrain#" + facet], a, b },
          census,
          oracle,
        );
        return { ok, failures, isolation };
      };
      const order = run("order"),
        incidence = run("incidence");
      const c = census.find((c) => c.id === "relation.derivedBy.aggregate-to-grain.toGrain#order");
      const collision = collides(resolveSide(a, oracle).fixture, resolveSide(b, oracle).fixture, c);
      check(left + "/" + right + " order collision", collision, true);
      check(
        left + "/" + right + " attribution",
        incidence.failures.map((f) => f.code),
        [exp.incidenceRefusal],
      );
      trials.push({ left, right, a, b, order, incidence, collision });
    }
  const summary = {
    orderAccepted: trials.filter((t) => t.order.ok).length,
    incidenceAccepted: trials.filter((t) => t.incidence.ok).length,
  };

  check("independent renamings", summary, {
    orderAccepted: exp.orderAccepted,
    incidenceAccepted: exp.incidenceAccepted,
  });
  // An ordinary legal identifier can also name a property on Object.prototype.
  maps.inherited = { orchard: "constructor" };
  check("unmapped owner", renameSubject("constructor", {}), "constructor");
  const inherited = side(1, "inherited");
  const named = resolveSide(inherited, oracle).fixture;
  assert.deepEqual(alphaRename(named, {}).structure, named.structure);
  const a = side(0, "identity");
  check(
    "inherited alias admission",
    checkWitness(
      {
        coordinates: ["relation.derivedBy.aggregate-to-grain.toGrain#order"],
        a,
        b: inherited,
      },
      census,
      oracle,
    ).ok,
    true,
  );

  // The extra assertion edit is outside the permuted target list. It cannot
  // make that permutation evidence for incidence. Lexical sorting of the
  // original fields would also introduce a defect on the unchanged sibling.
  maps.sorted = { district: "a", ward: "b", block: "c" };
  const combined = [];
  for (const key of ["identity", "sorted"]) {
    for (const facet of ["order", "incidence"]) {
      const left = side(0, key),
        right = side(1, key);
      right.patch[1].value[0].op = "count";
      const coordinates = [
        "assertion.aggregate.op:count~min",
        "relation.derivedBy.aggregate-to-grain.toGrain#" + facet,
      ];
      const result = checkWitness({ coordinates, a: left, b: right }, census, oracle);
      combined.push({ key, facet, result });
      check(
        key + " combined " + facet,
        [result.ok, result.failures.map((f) => f.code)],
        facet === "order" ? [true, []] : [false, ["DIFFERENCE_MISATTRIBUTED"]],
      );
    }
  }
  return { summary, trials, inherited, combined };
}
const renaming = renameExperiment(trials);

// A lexically sorted mirror agrees with raw sorting. Its positional names
// are f3, f1, f2. The comparison would have two possible images.
const { a, b } = structuredClone(renaming.trials[0]);
for (const s of [a, b]) {
  for (const owner of results) s.patch[0].value.relations[owner].grain = spec.mirrors[1];
}
const coordinates = ["incidence", "order"].map((f) => "relation.derivedBy.aggregate-to-grain.toGrain#" + f);
const joint = checkWitness({ coordinates, a, b }, census, oracle);
check(
  "positional confluence",
  joint.failures.map((f) => f.code),
  ["ERASURE_NOT_CONFLUENT", "ERASURE_NOT_CONFLUENT"],
);
check(
  "positional cause",
  joint.failures.map((f) => f.detail.includes("positional comparison")),
  [true, true],
);
check("no isolation claim", joint.isolation, []);
console.log(
  JSON.stringify(
    { start, end: identity(), digest, summary, failures, renaming, joint, witnesses, trials },
    null,
    2,
  ),
);
if (failures.length) process.exitCode = 1;
