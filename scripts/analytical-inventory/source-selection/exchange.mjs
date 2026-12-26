import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { checkSeparation, loadQuotientContext, readCoordinate, retained } from "../../../packages/ds-codegen/src/analytical/final-quotient.ts";
import { loadOracle, loadWitnesses, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { alphaRename } from "../../../packages/ds-codegen/src/analytical/alpha-rename.ts";
import { nameBlindMap } from "../../../packages/ds-codegen/src/analytical/quotient.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");


const raw = readFileSync(new URL("exchange.json", import.meta.url));
const digest = createHash("sha256").update(raw).digest("hex");
if (digest !== "bd34fa6ef94829c809be52fa34105f984bb88070ba4d5a9cc1051db78d7b9c59") throw Error("Exchange prediction drift");
const { operators, predictions } = JSON.parse(raw);
const oracle = loadOracle(), ctx = loadQuotientContext("REL-VIEW-ALGEBRA-01", oracle);
const ledger = loadWitnesses().witnesses;
const failures = [], probes = [], corpus = {};
function check(label, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) failures.push({ label, actual, expected });
}
const content = ({ structure, assertions, evidence }) => ({ structure, assertions, evidence });
// Keep the official population intact. Repeat the measurement after grouping
// the renamed payloads to expose repeated evidence under different fixture ids.
const groups = [];
for (const specimen of ctx.specimens) {
  const group = groups.find(g => isDeepStrictEqual(content(g[0].renamed), content(specimen.renamed)));
  if (group) group.push(specimen);
  else groups.push([specimen]);
}
const distinctContent = groups.map(group => {
  const grounded = group.filter(s => s.outcome !== undefined);
  for (const s of grounded) check("same content " + s.id, s.outcome, grounded[0].outcome);
  return grounded[0] ?? group[0];
});
const repeats = groups.filter(g => g.length > 1).map(g => g.map(s => s.id));
const source = kind => "relation.derivedBy." + kind + ".from#incidence";
const arms = { live: ctx.live, reduced: new Set(ctx.live) };
for (const [id, verdict] of ctx.verdicts) {
  if (verdict === "unresolved" || verdict === "required-derived-vocabulary") arms.reduced.delete(id);
}
for (const kinds of [["graph"], ["project"], ["graph", "project"]]) {
  const live = new Set(ctx.live);
  for (const kind of kinds) live.delete(source(kind));
  arms[kinds.join("+")] = live;
}
for (const [name, live] of Object.entries(arms)) {
  const report = checkSeparation({ ...ctx, live });
  const byContent = checkSeparation({ ...ctx, live, specimens: distinctContent });
  corpus[name] = { ...report, byContent };
  if (name === "live") check("live corpus", report.collapsed, []);
  if (name !== "live" && name !== "reduced") {
    check(name + " corpus loss", report.collapsed.length >= name.split("+").length, true);
  }
}

// The single-result comparisons are filed witnesses. The twins are separate
// sensitivity probes. A subject change is invisible to status, codes and terms.
function exchange(spec, mode) {
  const { kind, sources, output, code, subjects, evidence } = spec;
  const matches = ledger.filter(w => isDeepStrictEqual(w.coordinates, [source(kind)]));
  if (matches.length !== 1) throw Error("Expected one source witness for " + kind);
  const cases = [0, 1].map(i => {
    const fixture = structuredClone(resolveSide(matches[0].a, oracle).fixture);
    const relations = fixture.structure.relations;
    relations[output].derivedBy.from = sources[i];
    if (mode === "twin") {
      relations.twin = structuredClone(relations[output]);
      relations.twin.derivedBy.from = sources[1-i];
    }
    check("schema", oracle.validate(fixture), []);
    const result = judge(fixture.structure, fixture.assertions, fixture.evidence);
    const fails = mode === "twin" || i === 0;
    const outcome = { status: fails ? "illegal" : "admissible", codes: fails ? [code] : [], terms: [] };
    check(kind + " " + mode + " " + i, [result.status, result.diagnostics, result.obligations,
      result.derivations.map(d => [d.kind, d.code, d.subject, d.evidenceClass])],
      [outcome.status, [], [], fails ? [["diagnostic", code, subjects[i], evidence]] : []]);
    return { id: kind + mode + i, fixture, renamed: alphaRename(fixture, nameBlindMap(fixture)), result, outcome };
  });
  // Resolve by content. A corpus fixture can precede its witness in the
  // deduplicated population, and patched fixture ids are not unique.
  const owners = mode === "single" ? cases.map(c => {
    const bound = ctx.specimens.filter(s => isDeepStrictEqual(content(s.renamed), content(c.renamed)));
    check(c.id + " grounded", bound.map(s => s.outcome), [c.outcome]);
    return bound[0]?.id;
  }).sort() : [];
  const reads = {};
  for (const [name, live] of Object.entries(arms)) {
    const context = { ...ctx, live, specimens: cases };
    const separation = checkSeparation(context);
    const changed = [];
    for (const [coord, plan] of ctx.plans) {
      if (!retained(coord, context)) continue;
      const values = cases.map(c => readCoordinate(c.renamed, plan));
      if (values[0] !== values[1]) changed.push({ coord, values });
    }
    const expected = predictions[mode];
    const distinct = name.split("+").includes(kind) ? expected.withoutOwnSourceDistinct
      : name === "live" || name === "reduced" ? expected.withSourceDistinct : expected.withoutOtherSourceDistinct;
    const label = [kind, mode, name].join(" ");
    check(label + " readings", changed.map(x => x.coord), distinct ? [source(kind)] : []);
    check(label + " compared", separation.differingPairs, expected.coarseDiffering);
    check(label + " lost", separation.collapsed.length, distinct ? 0 : expected.coarseDiffering);
    if (mode === "single") {
      const lost = corpus[name].collapsed.some(p => isDeepStrictEqual([p.a, p.b].sort(), owners));
      check(label + " filed pair lost", lost, !distinct);
      const lostByContent = corpus[name].byContent.collapsed.some(p => isDeepStrictEqual([p.a, p.b].sort(), owners));
      check(label + " distinct pair lost", lostByContent, !distinct);
    }
    reads[name] = { separation, changed };
  }
  probes.push({ kind, mode, cases, reads });
}
for (const spec of operators) for (const mode of ["single", "twin"]) exchange(spec, mode);
check("revision", git("rev-parse", "HEAD"), revision);
check("changes", git("status", "--short"), changes);
console.log(JSON.stringify({ revision, changes, digest, probes, corpus, repeats, failures }, null, 2));
if (failures.length) process.exitCode = 1;
