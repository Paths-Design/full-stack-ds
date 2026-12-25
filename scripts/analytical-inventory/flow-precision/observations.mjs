import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { loadOracle } from "../../../packages/ds-codegen/src/analytical/necessity.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const oracle = loadOracle();

// ObservationRecord permits a payload alongside a missingness tag. The tag
// prevents the payload from proving either an endpoint or a measured amount.
const trials = [];
for (const tag of [undefined, "absent", "censored", "suppressed"]) {
  for (const field of ["src", "dst", "amount"]) {
    for (const out of [5, 7]) {
      const fixture = structuredClone(oracle.fixtures.get("FX_FLOW_EDGES_LEAK_AT_MIDDLE_NODE"));
      fixture.assertions[0].nulls = "exclude";
      for (const relation of Object.values(fixture.structure.relations)) relation.fields[field].permits = { null: true };
      const edges = [{ src: "a", dst: "b", amount: 5 }, { src: "b", dst: "c", amount: out }];
      const row = edges[field === "src" ? 1 : 0];
      row[field] = tag ? { value: row[field], null: tag } : { value: row[field] };
      fixture.evidence.rows.edges = edges;
      const want = tag ? "unproven" : out === 5 ? "admissible" : "illegal";
      const findings = tag ? [["obligation", "invariant:conservation", "routed", "instance"]]
        : out === 5 ? [] : [["diagnostic", "REL_FLOW_NOT_CONSERVED", "routed.b", "instance"]];
      const validation = oracle.validate(fixture);
      const result = judge(fixture.structure, fixture.assertions, fixture.evidence);
      const actual = result.derivations.map(d => [d.kind, d.term ?? d.code, d.subject, d.evidenceClass]);
      const ok = !validation.length && want === result.status && !result.diagnostics.length &&
        !result.obligations.length && isDeepStrictEqual(actual, findings);
      trials.push({ field, tag: tag ?? "observed", out, edges, validation, want, result, ok });
    }
  }
}
const failures = trials.filter(t => !t.ok).length;
console.log(JSON.stringify({ revision, changes, trials, failures }, null, 2));
if (failures || revision !== git("rev-parse", "HEAD") || changes !== git("status", "--short")) process.exitCode = 1;
