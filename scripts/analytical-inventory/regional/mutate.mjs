// Run in a fresh Node process with the same TypeScript loader as replay.mjs.
// Remove one induced obligation in memory, leaving the source and oracle untouched.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import ts from "typescript";

const target = new URL("../../../packages/ds-codegen/src/analytical/projection.ts", import.meta.url);
let replacements = 0;
const selection = process.argv.includes("--selection");
const hooks = registerHooks({
  load(url, context, next) {
    if (url !== target.href) return next(url, context);
    const source = readFileSync(target, "utf8");
    const anchor = selection ? 'retained.push(p);' : 'out.add("partition-membership");';
    const at = source.indexOf(anchor, source.indexOf("export function inducedClaims("));
    if (at < 0) throw new Error("Induction control did not reach its target");
    const altered = process.argv.includes("--intact") ? source : source.slice(0, at)
      + (selection ? 'if (p.measure !== "area") retained.push(p);' : "") + source.slice(at + anchor.length);
    const sha = value => createHash("sha256").update(value).digest("hex");
    console.error(JSON.stringify({ url, source: sha(source), loaded: sha(altered) }));
    replacements++;
    hooks.deregister();
    return { format: "module", shortCircuit: true, source: ts.transpileModule(altered, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText };
  },
});
await import("./replay.mjs");
const { checks } = await import("./oracle.mjs");
if (process.argv.includes("--intact")) {
  if (replacements !== 1 || checks.some(c => !c.pass)) process.exitCode = 2;
} else if (selection) {
  if (replacements !== 1 || !checks.some(c=>c.name==="both membership" && !c.pass)
      || !checks.some(c=>c.name==="day2 metric" && !c.pass)) process.exitCode = 2;
  else console.error("Detected omitted area program at membership and consumer extent");
} else if (replacements !== 1 || !checks.some(c => c.name === "both cartesian|position|area" && !c.pass)
    || !checks.some(c => c.name === "both membership" && c.pass)) {
  console.error("Expected unchanged membership and independent detection of the missing partition claim");
  process.exitCode = 2;
} else {
  console.error("Detected dropped partition-membership with unchanged candidate membership");
}
