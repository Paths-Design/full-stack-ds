import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

const bytes = readFileSync(new URL("./experiment.json", import.meta.url));
export const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "f3b8a823aa90b5227390d377d5c9fa0a9fadfa86d5cd5a34b84fc87f2df9be7d")
  throw new Error("Regional predictions differ from 588ee8311");
export const { expected, ...input } = JSON.parse(bytes);
export const checks = [];
export function check(name, want, actual) {
  if (checks.some(c => c.name === name)) throw new Error("Duplicate check " + name);
  checks.push({ name, want, actual, pass: isDeepStrictEqual(want, actual) });
}

// Compare multisets including multiplicity and scalar type. Ordering has its own check.
export const canonical = tuples => tuples.map(tuple => JSON.stringify(tuple)).sort();
export function programs(observed, names) {
  return isDeepStrictEqual(canonical(names.map(id => [id, expected.programs[id]])),
    canonical(observed.map(p => [p.id, p.claims])));
}
export function distinguishable(rows) {
  return rows.length === expected.day1.length &&
    rows.every(r => typeof r.text === "string" && r.text.trim()) &&
    new Set(rows.map(r => r.text)).size === rows.length;
}
export function controls(good) {
  const ids = Object.keys(expected.programs);
  const faults = {
    missingClaim: good.map(p => ({ ...p, claims: p.claims.filter(c => c !== "ratio-comparability") })),
    omitted: good.slice(1),
    illegal: [...good, { id: "cartesian|text|position", claims: [] }],
    repeated: [...good, good[0]],
  };
  check("unchanged control", true, programs(good, ids));
  for (const [name, altered] of Object.entries(faults))
    check("reject " + name, false, programs(altered, ids));
  const rows = expected.day1.map(([key]) => ({ text: JSON.stringify(key) }));
  check("typed control", true, distinguishable(rows));
  check("reject collision", false, distinguishable([rows[0], rows[0], ...rows.slice(2)]));
  return faults;
}
