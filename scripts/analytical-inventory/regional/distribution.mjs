import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { deepStrictEqual, equal } from "node:assert/strict";
import { expected, digest as regionalDigest } from "./oracle.mjs";
import { RelationalStructure } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { checkDerivations } from "../../../packages/ds-codegen/src/analytical/derivation.ts";
import { deriveStatus } from "../../../packages/ds-codegen/src/analytical/judgment.ts";
import { projectionSupport } from "../../../packages/ds-codegen/src/analytical/projection.ts";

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
  return {name,input,want,arithmetic,request:request.success ? {accepted:true}
    : {accepted:false,issues:request.error.issues},
    declarationOnly:findings ? {status:deriveStatus([],[],findings),findings} : control.error.issues};
});
const support = projectionSupport("relation",predictions.task);
const blocked = cases.filter(c=>c.arithmetic && !c.request.accepted).map(c=>c.name);
console.log(JSON.stringify({revision:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  changes:execFileSync("git",["status","--short"],{encoding:"utf8"}).trim(),
  digest,regionalDigest,cases,support,blocked,
  observedMembership:null,observedGeometry:null},null,2));
// A boundary probe cannot attest to the missing production consumer.
if (!support.supported || blocked.length) process.exitCode=1;
