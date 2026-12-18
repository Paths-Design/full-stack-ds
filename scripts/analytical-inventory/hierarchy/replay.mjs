import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual as same } from "node:util";
const bytes = readFileSync(new URL("expected.json", import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "daabb94774e8178e0b940385fc33674d2360902c2725c638b1d16095066e5875") throw Error("changed predictions");
const plan = JSON.parse(bytes);
const git = (...args) => execFileSync("git", args, { encoding:"utf8" }).trim();
const report = { revision:git("rev-parse","HEAD"), changes:git("status","--short"), digest, cases:{}, failures:[] };
const check = (id, ok) => { if (!ok) report.failures.push(id); };
const api = await import("../../../packages/ds-codegen/src/analytical/hierarchy-result.ts");
const {digestOf,HIERARCHY_BASIS,INVENTORY_BASIS} = await import("../../../packages/ds-codegen/src/analytical/authority.ts");
report.basis = { hierarchy:digestOf(HIERARCHY_BASIS), inventory:digestOf(INVENTORY_BASIS) };
function request(spec = plan) {
  const [first, second, measure] = spec.columns;
  const key = { transformation:"nominal", key:true };
  const count = { transformation:"ratio", unit:{units:[spec.unit]}, additivity:{kind:"additive"} };
  const source = { grain:[first,second], fields:{[first]:key,[second]:key,[measure]:count} };
  const rows = list => list.map(([x,y,z])=>({[first]:x,[second]:y,[measure]:z}));
  return structuredClone({
    structure:{relations:{
      base:source, other:source, grouped:{...source,derivedBy:{kind:"nest",from:"base",levels:[first,second]}},
      totals:{grain:[first],fields:{[first]:key,[measure]:count},derivedBy:{kind:"aggregate-to-grain",from:"grouped",toGrain:[first]}}
    }},
    result:"totals", assertion:{kind:"aggregate",relation:"grouped",field:measure,op:"sum",along:[second]},
    evidence:{rows:{base:rows(spec.stock),other:rows(spec.alternate ?? spec.stock)}}
  });
}
function observe(name, req, expected) {
  const result = api.deriveHierarchy(req);
  report.cases[name] = result;
  if (typeof expected === "string") {
    check(name, result.kind === expected && !("groups" in result));
    return;
  }
  check(name, result.kind === "selected");
  if (result.kind !== "selected") return;
  const table = api.hierarchyTable(result);
  const walk = api.hierarchyTraversal(result);
  const rows = expected.flatMap(([a,total,leaves])=>leaves.map(([b,value])=>[a,b,value,total]));
  const stops = expected.flatMap(([a,total,leaves])=>[[[a],total],...leaves.map(([b,value])=>[[a,b],value])]);
  check(name+" table",same(table.rows,rows));
  check(name+" traversal",same(walk.stops,stops));
  for(const peer of [table,walk]){
    check(name+" unit",peer.unit===(name==="holdout"?"cartons":"items"));
    check(name+" levels",same(peer.levels,req.structure.relations.grouped.derivedBy.levels));
  }
  report.cases[name]={result,table,walk};
  if(name==="holdout"){
    const swapped=structuredClone(walk.stops);
    [swapped[2][0][0],swapped[5][0][0]]=[swapped[5][0][0],swapped[2][0][0]];
    check("equal reassignment",!same(swapped,stops));
  }
  if(name==="original")check("zero loss",!same(table.rows.filter(r=>r[2]!==0),rows));
}
observe("original",request(),plan.cases.original);
observe("holdout",request(plan.holdout),plan.cases.holdout);
for(const name of ["rebound","bothReversed","rowPermutation","wrongPrefix","reverseLevelsOnly","wrongSummedAxis",
  "unitContradiction","duplicate","derivedEvidence","missingSource","missingQuantity","empty","mean"]){
  const req=request(), r=req.structure.relations, rows=req.evidence.rows;
  if(name==="rebound")r.grouped.derivedBy.from="other";
  if(name==="rowPermutation")rows.base.reverse();
  if(["bothReversed","reverseLevelsOnly"].includes(name))r.grouped.derivedBy.levels.reverse();
  if(["wrongPrefix","bothReversed"].includes(name)){
    r.totals.grain=["depot"]; r.totals.derivedBy.toGrain=["depot"];
    r.totals.fields={depot:r.base.fields.depot,qty:r.base.fields.qty};
    req.assertion.along=["zone"];
  }
  if(name==="wrongSummedAxis")req.assertion.along=["zone"];
  if(name==="unitContradiction")rows.base[0].qty={value:7,unit:"kg"};
  if(name==="duplicate")rows.base.push(rows.base[0]);
  if(name==="derivedEvidence")rows.totals=[{zone:"north",qty:999}];
  if(name==="missingSource")delete rows.base;
  if(name==="missingQuantity")delete rows.base[0].qty;
  if(name==="empty")rows.base=[];
  if(name==="mean")req.assertion.op="mean";
  observe(name,req,plan.cases[name] ?? (name==="rowPermutation"?plan.cases.original:plan.controls[name]));
}
console.log(JSON.stringify(report,null,2));
if(report.failures.length)process.exitCode=1;
