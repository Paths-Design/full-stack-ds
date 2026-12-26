import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { loadOracle } from "../../../packages/ds-codegen/src/analytical/necessity.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const digests = {};
function frozen(name, digest) {
  const bytes = readFileSync(new URL(name, import.meta.url));
  digests[name] = createHash("sha256").update(bytes).digest("hex");
  if (digests[name] !== digest) throw Error("Prediction drift in " + name);
  return JSON.parse(bytes);
}
const expected = frozen("predictions.json", "a441a2483fef6fa26bd49af9747e5fc224075051ee5e0e68187117eb1a3d4eed");
const holdout = frozen("holdout-predictions.json", "c4f2d0159130d9833cca66fa88c4aef2411b201630462838dafcddcb23b9e52c");
const cases = [...expected.cases.map(([n, a, b, want]) => [n, a, b, 0, want]), ...holdout.cases];
const oracle = loadOracle();
const trials = [];

// Each contrast uses a single power-of-two scale. Compare the original
// integer coefficients before constructing observations or calling the judge.
const sum = values => values.reduce((total, value) => total + BigInt(value), 0n);
for (const [name, x, y, exponent, want] of cases) {
  const scale = 2 ** exponent;
  if (![...x, ...y].every(v => Number.isSafeInteger(v) && Number.isFinite(v * scale) && v * scale / scale === v))
    throw Error("Lossy observation in " + name);
  if ((sum(x) === sum(y)) !== (want === "admissible")) throw Error("Arithmetic disagrees with prediction in " + name);
  const findings = want === "illegal" ? [["diagnostic", expected.diagnostic, expected.subject, expected.evidence]] : [];
  for (const swap of [false, true]) {
    const [a, b] = swap ? [y, x] : [x, y];
    for (const reverse of [false, true]) {
      const fixture = structuredClone(oracle.fixtures.get(expected.base));
      const rows = [
        ...a.map((v, i) => ({ src: "s" + i, dst: "b", amount: v * scale })),
        ...b.map((v, i) => ({ src: "b", dst: "t" + i, amount: v * scale })),
      ];
      fixture.evidence.rows.edges = reverse ? rows.reverse() : rows;
      const validation = oracle.validate(fixture);
      const result = judge(fixture.structure, fixture.assertions, fixture.evidence);
      const actual = result.derivations.map(d => [d.kind, d.code, d.subject, d.evidenceClass]);
      const ok = !validation.length && result.status === want && !result.diagnostics.length &&
        !result.obligations.length && isDeepStrictEqual(actual, findings);
      trials.push({ name, swap, reverse, into: String(sum(a)), out: String(sum(b)), exponent, want, rows, validation, result, ok });
    }
  }
}
const failures = trials.filter(t => !t.ok).length;
console.log(JSON.stringify({ revision, changes, digests, trials, failures }, null, 2));
if (failures || revision !== git("rev-parse", "HEAD") || changes !== git("status", "--short")) process.exitCode = 1;
