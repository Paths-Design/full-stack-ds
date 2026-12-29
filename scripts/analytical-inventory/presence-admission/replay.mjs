import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { loadCensus, loadPlans } from "../../../packages/ds-codegen/src/analytical/census.ts";
import { checkWitness, loadOracle, loadWitnesses, resolveSide } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { executePlan } from "../../../packages/ds-codegen/src/analytical/erasure-plan.ts";
import { canonical } from "../../../packages/ds-codegen/src/analytical/quotient.ts";

const git = (...args) => execFileSync("git", args, { encoding:"utf8" }).trim();
const revision = git("rev-parse","HEAD");
const changes = git("status","--short");
const bytes = readFileSync(new URL("./expected.json", import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "bfdd6ec0c0c12f8ad7d883c7ddf6d8eef8b3f745e739593d9f4a9acb730dc09b") throw Error("Prediction drift");
const expected = JSON.parse(bytes);
const oracle = loadOracle(), census = loadCensus(), plans = loadPlans();
const failures = [], observations = {}, trials = [];
const check = (label, actual, wanted) => {
  if (!isDeepStrictEqual(actual, wanted)) failures.push({ label, actual, wanted });
};
for (const c of expected.cases) {
  const outcome = { status:c.status, codes:c.code ? [c.code] : [], terms:c.term ? [c.term] : [] };
  const side = c.fixture ? {fixture:c.fixture} : {base:c.base, patch:[{delete:c.remove}], outcome, cause:c.cause};
  const resolved = resolveSide(side,oracle);
  check(c.name + " adjudication", resolved.outcome, outcome);
  const f = resolved.fixture;
  check(c.name + " schema",oracle.validate(f),[]);
  const judgment = judge(f.structure,f.assertions,f.evidence);
  check(c.name + " status",judgment.status,c.status);
  for (const domain of ["diagnostics","obligations","derivations"]) {
    const finding = domain === "diagnostics" ? c.code : domain === "obligations" ? c.term : null;
    check(c.name + " " + domain, judgment[domain].map(d=>[d.code ?? d.term,d.subject,d.evidenceClass]),
      finding ? [[finding,c.subject,c.evidence]] : []);
  }
  observations[c.name] = {side, fixture:f, judgment};
}
for (const [coordinate, pairs] of Object.entries(expected.pairs)) {
  for (const [left,right,reason] of pairs) {
    for (const order of [[left,right],[right,left]]) {
      const [a,b] = order.map(k=>observations[k]);
      const {ok,failures:errors,isolation} = checkWitness({coordinates:[coordinate],a:a.side,b:b.side},census,oracle);
      const images = [a,b].map(s=>executePlan(s.fixture,plans.get(coordinate)));
      const changed = [a,b].map((s,i)=>!isDeepStrictEqual(s.fixture,images[i]));
      const collision = canonical(images[0]) === canonical(images[1]);
      const name = order.join("/");
      check(name + " collision",collision,reason !== "NO_COLLISION");
      check(name + " deletion",changed,order.map(k=>!["unrestricted","noRows","emptyMap"].includes(k)));
      check(name + " admission",[ok,errors.map(e=>e.code)],[!reason,reason?[reason]:[]]);
      trials.push({coordinate,order,changed,collision,ok,errors,isolation});
    }
  }
}
const filed = loadWitnesses().witnesses.filter(w=>w.coordinates.length===1 && w.coordinates[0] in expected.pairs);
if (!process.argv.includes("--probe")) {
  for (const [coordinate,pairs] of Object.entries(expected.pairs)) {
    const [a,b] = pairs[0].map(k=>observations[k]?.side);
    check(coordinate + " filing",filed.filter(w=>w.coordinates[0]===coordinate).map(w=>[w.a,w.b]),[[a,b]]);
  }
}
check("revision",git("rev-parse","HEAD"),revision);
check("changes",git("status","--short"),changes);
console.log(JSON.stringify({revision,changes,digest,observations,trials,filed,failures},null,2));
if (failures.length) process.exitCode = 1;
