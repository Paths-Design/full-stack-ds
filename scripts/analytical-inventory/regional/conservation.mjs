import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL, fileURLToPath } from "node:url";
import { resolve } from "node:path";

const observer = fileURLToPath(new URL("../../../",import.meta.url));
const engine = process.argv[2] ? resolve(process.argv[2]) : observer;
const source = file=>pathToFileURL(resolve(engine,"packages/ds-codegen/src/analytical",file));
function identity(cwd) {
  const git = (...args)=>execFileSync("git",args,{cwd,encoding:"utf8"}).trim();
  return {cwd,revision:git("rev-parse","HEAD"),changes:git("status","--short")};
}
const provenance = {
  observer:identity(observer),engine:identity(engine),
  sources:["relation-model.ts","derivation.ts"].map(file=>({
    path:source(file).href,sha256:createHash("sha256").update(readFileSync(source(file))).digest("hex")
  }))
};
const { Evidence, RelationalStructure } = await import(source("relation-model.ts").href);
const { checkDerivations } = await import(source("derivation.ts").href);

const bytes = readFileSync(new URL("./conservation.json",import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "541433c10beb2c00b4175656a3bb8b0d6b45d8fbdf5d33dc00fb6750a4ed7b79")
  throw new Error("Conservation predictions differ from 3badcf554");
const key = {transformation:"nominal",key:true};
const edges = {grain:["src","dst"],fields:{src:key,dst:key,qty:{transformation:"ratio"}}};
const structure = RelationalStructure.parse({relations:{edges,flow:{...edges,derivedBy:{
  kind:"graph",from:"edges",edgeFrom:"src",edgeTo:"dst",value:"qty",requiresConservation:true
}}}});
const cases = JSON.parse(bytes).cases.map(({name,rows,imbalances,obligation})=>{
  const evidence = Evidence.parse({rows:{edges:rows.map(([src,dst,qty])=>({src,dst,qty:qty===null?{null:"absent"}:qty}))}});
  const findings = checkDerivations(structure,evidence);
  const expected = obligation ? [obligation] : imbalances.map(()=>"REL_FLOW_NOT_CONSERVED");
  const actual = findings.map(f=>f.code??f.term);
  const pass = isDeepStrictEqual(expected,actual) && (obligation
    ? findings[0].kind==="obligation" && findings[0].subject==="flow" && findings[0].evidenceClass==="instance"
    : imbalances.every(([node,incoming,outgoing])=>{
        // The frozen examples contain ordinary strings and numeric endpoints.
        const label = typeof node==="number" ? "#"+node : node;
        return findings.some(f=>f.kind==="diagnostic" && f.subject==="flow."+label &&
          f.detail.startsWith(`flow into ${label} is ${incoming} but flow out is ${outgoing},`));
      }));
  return {name,rows,imbalances,expected,actual,findings,pass};
});
console.log(JSON.stringify({provenance,digest,structure,cases},null,2));
if(cases.some(c=>!c.pass)) process.exitCode=1;
