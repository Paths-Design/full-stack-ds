import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { deepStrictEqual, equal } from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { expected, input as sourceData, digest as regionalDigest } from "./oracle.mjs";
import { deriveIntervals, loadIntervalView, renderIntervalSchema } from "../../../packages/ds-codegen/src/analytical/interval-view.ts";
import { RelationalStructure } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { checkDerivations } from "../../../packages/ds-codegen/src/analytical/derivation.ts";
import { deriveStatus } from "../../../packages/ds-codegen/src/analytical/judgment.ts";
import { projectionSupport } from "../../../packages/ds-codegen/src/analytical/projection.ts";
import { digestOf, INTERVAL_BASIS } from "../../../packages/ds-codegen/src/analytical/authority.ts";

if (process.argv[2] === "--schema") {
  process.stdout.write(renderIntervalSchema());
} else {
  await observe();
}

async function observe() {
const view = loadIntervalView();
deepStrictEqual(view.rows.stock.map(row=>sourceData.stockColumns.map(col=>row[col])),sourceData.stock);
deepStrictEqual(view.rows.locations.map(row=>[row.id,row.region]),sourceData.locations);
deepStrictEqual(view.rows.products.map(row=>[row.id,row.unit]),sourceData.products);
const bytes = readFileSync(new URL("./distribution.json",import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
equal(digest,"df346390aeaf6c22a40c5ed28e02f494c6b97c44f011da2d291b88b18cf4d949");
const predictions = JSON.parse(bytes);
const source = {grain:["warehouse"],fields:{
  warehouse:{transformation:"nominal",key:true},quantity:{transformation:"ratio"}
}};
const cases = Object.entries(predictions.inputs).map(([name,input])=>{
  const want = predictions.expected[name];
  // Check hand calculations against the frozen population only. Never feed these
  // assignments or heights to the engine as observations of its own output.
  let arithmetic;
  if (typeof want !== "string") {
    const widths = input.cuts.slice(1).map((hi,i)=>hi-input.cuts[i]);
    const members = widths.map((_,i)=>expected.day2.filter(([,v])=>
      input.closure==="left-closed" ? input.cuts[i]<=v && v<input.cuts[i+1]
        : input.cuts[i]<v && v<=input.cuts[i+1]).map(([key])=>key));
    deepStrictEqual(members,want.members);
    deepStrictEqual(members.map(keys=>keys.length),want.counts);
    const areas = want.heights.map(([n,d],i)=>n*widths[i]/d);
    deepStrictEqual(areas,want.counts);
    equal(areas.reduce((a,b)=>a+b,0),expected.day2.length);
    arithmetic = {widths,areas,countAsHeightArea:widths.reduce((a,w,i)=>a+w*want.counts[i],0)};
  }
  const parse = fields=>RelationalStructure.safeParse({relations:{source,
    observations:{...source,derivedBy:{kind:"bin",from:"source",field:"quantity",...fields}}
  }});
  const request = parse(input);
  // Declaration-only control isolates what the engine knows without cuts.
  const control = parse(input.closure ? {closure:input.closure} : {});
  const findings = control.success ? checkDerivations(control.data) : null;
  const observed=deriveIntervals({...view,intervals:input});
  const resolution=name==="missingClosure" ? "refused" : want;
  const matches=result=>typeof resolution==="string"
    ? result.kind===resolution && (name!=="missingClosure" || result.reason==="REL_BIN_CLOSURE_UNDECLARED")
    : result.kind==="qualified" && result.closure===input.closure && result.total===16 &&
      result.unit===predictions.measure && result.bins.length===want.counts.length &&
      result.bins.every((bin,i)=>bin.lower===input.cuts[i] && bin.upper===input.cuts[i+1] &&
        isDeepStrictEqual(bin.members,want.members[i]) && bin.count===want.counts[i] &&
        bin.density===want.heights[i][0]/want.heights[i][1]);
  const pass=matches(observed);
  let controls;
  if (name==="original" && pass) {
    const swapped=structuredClone(observed);
    const [a,b]=swapped.bins;
    [a.members,b.members]=[b.members,a.members];
    const counts=structuredClone(observed);
    for (const bin of counts.bins) bin.density=bin.count;
    controls={swappedAccepted:matches(swapped),countsAsDensityAccepted:matches(counts)};
    deepStrictEqual(controls,{swappedAccepted:false,countsAsDensityAccepted:false});
  }
  return {name,input,want,arithmetic,observed,pass,controls,
    predictionMatched:typeof want==="string" ? observed.kind===want : pass,
    adjudication:name==="missingClosure"?"Declaration error per REL_BIN_CLOSURE_UNDECLARED":undefined,
    request:request.success ? {accepted:true}
    : {accepted:false,issues:request.error.issues},
    declarationOnly:findings ? {status:deriveStatus([],[],findings),findings} : control.error.issues};
});
const support = projectionSupport("relation",predictions.task);
const intervalSupport = projectionSupport("interval",predictions.task);
const projection = process.argv[2]==="--derivation-only" ? null :
  (await (await import("./interval-replay.mjs")).runIntervals()).report;
const blocked = cases.filter(c=>!c.pass).map(c=>c.name);
console.log(JSON.stringify({revision:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  changes:execFileSync("git",["status","--short"],{encoding:"utf8"}).trim(),
  digest,regionalDigest,intervalBasis:digestOf(INTERVAL_BASIS),cases,support,intervalSupport,projection,blocked,
  contradictedPredictions:cases.filter(c=>!c.predictionMatched).map(c=>c.name),
  unobserved:["rendered-geometry"],
  observedMembership:cases.map(c=>c.observed.kind==="qualified"?c.observed.bins.map(b=>b.members):null),
  observedGeometry:null},null,2));
// The source-grain control must remain unsupported even when the derived
// interval population has lawful outputs. Geometry needs a separate browser.
if (blocked.length || support.supported || (projection && (!intervalSupport.supported || projection.failures.length))) process.exitCode=1;
}
