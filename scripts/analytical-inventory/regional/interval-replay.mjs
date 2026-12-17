import { fileURLToPath } from "node:url";
import { loadIntervalView, deriveIntervals } from "../../../packages/ds-codegen/src/analytical/interval-view.ts";
import { digestOf, INTERVAL_BASIS, INTERVAL_PROJECTION_BASIS, COMPOSITE_OUTPUT_BASIS } from "../../../packages/ds-codegen/src/analytical/authority.ts";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { intervalOracle } from "./interval-oracle.mjs";
import { enumerateIntervals, intervalIdentity, realizeInterval } from "../../../packages/ds-codegen/src/analytical/interval-projection.ts";

const root = fileURLToPath(new URL("../../../",import.meta.url));
function source(cwd, files) {
  const git = (...args) => execFileSync("git",args,{cwd,encoding:"utf8"}).trim();
  return {cwd,revision:git("rev-parse","HEAD"),changes:git("status","--short"),
    hashes:Object.fromEntries(files.map(file=>[file,createHash("sha256").update(readFileSync(join(cwd,file))).digest("hex")]))};
}

export async function runIntervals(sourceRoot = root) {
  const project = "packages/ds-codegen/src/analytical/";
  const dir = "scripts/analytical-inventory/regional/";
  const engine = resolve(root);
  if (resolve(sourceRoot)!==engine) throw Error("Requalify and observe in one checkout");
  const origin = {
    intervalBasis:digestOf(INTERVAL_BASIS),
    intervalProjectionBasis:digestOf(INTERVAL_PROJECTION_BASIS),
    compositeOutputBasis:digestOf(COMPOSITE_OUTPUT_BASIS),
    authority:source(engine,[project+"interval-view.ts",project+"projection.ts","packages/ds-contracts/analytical-fixtures/interval-view.json",dir+"interval-programs.json",dir+"distribution.json"]),
    observer:source(root,[project+"interval-projection.ts",project+"projection.ts",dir+"interval-oracle.mjs",dir+"interval-replay.mjs",dir+"interval-peers.json"])
  };
  const oracle = intervalOracle(join(engine,dir));
  const {spec,domain} = oracle;
  const checks = [];
  const check = (name,pass) => checks.push({name,pass});
  const cases = {};
  const view = loadIntervalView();
  const scales = {x:24,y:120};
  const available = ["metric","readback"];
  for (const [name,profile] of Object.entries(spec.cases)) {
    const target = {id:name,spaces:profile.spaces,channels:profile.channels};
    const intervals = profile.cuts ? {cuts:profile.cuts,closure:"left-closed"} : domain.inputs.original;
    const analysis = deriveIntervals({...view,intervals});
    const search = enumerateIntervals(analysis,target);
    check(name+" exact candidate census and claims", oracle.membership(name,search));
    const outputs = search.decisions.filter(d=>d.accepted).map(d=>{
      const id = intervalIdentity(d);
      const output = realizeInterval(analysis,target,id,scales,available);
      check(name+" realized "+id, output.kind === (d.domain==="position"?"metric":"readback"));
      if (output.kind==="readback") check(name+" exact rows",oracle.readback(name==="equalWidths"?name:"original",output.rows));
      return {id,output};
    });
    cases[name]={target,search,outputs};
  }
  const target = cases.full.target;
  check("selected output is independent of target ID and channel order",
    JSON.stringify(cases.full.outputs)===JSON.stringify(cases.irrelevant.outputs));
  const metric = cases.metric.outputs[0].id;
  const readback = cases.readback.outputs[0].id;
  const controls = {};
  const analysis = deriveIntervals(view);
  const forged = structuredClone(analysis);
  check("immutable nested result",!Reflect.set(analysis.bins[0],"density",1)&&!Reflect.set(analysis.bins[0].members,0,"fake"));
  for (const bin of forged.bins) bin.density=bin.count;
  controls.forged=realizeInterval(forged,target,metric,scales,available);
  check("copied result with substituted counts refused",controls.forged.kind==="unavailable");
  check("copied result cannot authorize enumeration",enumerateIntervals(forged,target).decisions.length===0);
  for (const [name, selected, inventory, lowerers] of [
    ["missingLowerer",metric,target,["readback"]], ["lostLength",metric,cases.readback.target,available],
    ["wrongSelection",readback,cases.metric.target,available],
    ["staleCount",cases.equalWidths.outputs.find(x=>x.id.includes("|count|")).id,target,available],
  ]) {
    controls[name]=realizeInterval(analysis,inventory,selected,scales,lowerers);
    check(name,controls[name].kind==="unavailable");
  }
  for (const [name, change] of [
    ["missingClaim",d=>d.claims.pop()],["wrongQuantity",d=>{d.quantity="count";}],
    ["omittedProgram",d=>{d.accepted=false;}],
  ]) {
    const changed = structuredClone(cases.full.search);
    change(changed.decisions.find(d=>d.accepted && d.quantity==="density"));
    check(name+" rejected",!oracle.membership("full",changed));
  }
  const renamed = structuredClone(view);
  const rel = renamed.structure.relations.stock;
  rel.fields.amount = rel.fields.quantity;
  delete rel.fields.quantity;
  renamed.binds.source.measure="amount";
  for (const row of renamed.rows.stock.reverse()) {
    row.amount=row.quantity;
    delete row.quantity;
  }
  const rebound = deriveIntervals(renamed);
  check("renamed field and shuffled source",oracle.membership("full",enumerateIntervals(rebound,target)) &&
    JSON.stringify(rebound.bins)===JSON.stringify(analysis.bins));
  const absent = enumerateIntervals(deriveIntervals({...view,intervals:domain.inputs.missingCuts}),target);
  const unsupported = enumerateIntervals(analysis,target,"flow");
  check("missing premise", absent.status==="unproven" && absent.decisions.length===0);
  check("unavailable task", unsupported.status==="unsupported" && unsupported.decisions.length===0);
  const badScale = realizeInterval(analysis,target,metric,{x:24,y:Infinity},available);
  check("nonfinite scale refused",badScale.kind==="unavailable" && badScale.reason==="invalid scale");
  const stale=deriveIntervals({...view,intervals:domain.inputs.uncoveredZero});
  check("prior selection cannot restore a refused result",realizeInterval(stale,target,metric,scales,available).kind==="unavailable");
  const scenarios={};
  for (const name of ["original","padded","reversedClosure","emptyInterior","equalWidths"]) {
    const intervals = domain.inputs[name] ?? {cuts:spec.cases.equalWidths.cuts,closure:"left-closed"};
    const res=deriveIntervals({...view,intervals});
    const search=enumerateIntervals(res,target);
    check(name+" program set",oracle.membership(name==="equalWidths"?name:"full",search));
    scenarios[name] = search.decisions.filter(d=>d.accepted).map(d=>({
      quantity:d.quantity,output:realizeInterval(res,target,intervalIdentity(d),scales,available)
    }));
  }
  const collisions={};
  for (const name of ["original","earlier","exchanged"]) {
    const prediction=oracle.peers[name];
    const input=structuredClone(view);
    if (prediction.at) input.binds.source.at=prediction.at;
    for (const [key,value] of prediction.replace??[]) {
      const matches=input.rows.stock.filter(row=>row.day===prediction.at&&row.warehouse===key);
      if (matches.length!==1) throw Error("Expected one contribution per exchanged warehouse");
      matches[0].quantity=value;
    }
    const result=deriveIntervals(input);
    if(result.kind!=="qualified")throw Error(result.reason);
    const members=result.bins.map(bin=>bin.members);
    const outputs={metric:realizeInterval(result,target,metric,scales,available),
      readback:realizeInterval(result,target,readback,scales,available)};
    check(name+" source population",result.total===prediction.total&&isDeepStrictEqual(members,prediction.members));
    check(name+" peer outputs",outputs.metric.kind==="metric"&&outputs.readback.kind==="readback"&&oracle.readback(name,outputs.readback.rows));
    collisions[name]={at:input.binds.source.at,total:result.total,members,outputs};
    for (const peer of prediction.unchanged??[]) check(name+" collision "+peer,isDeepStrictEqual(outputs[peer],collisions.original.outputs[peer]));
    for (const peer of prediction.changed??[]) check(name+" separation "+peer,!isDeepStrictEqual(outputs[peer],collisions.original.outputs[peer]));
  }
  return {oracle,report:{origin,cases,controls,absent,unsupported,scenarios,collisions,checks,failures:checks.filter(c=>!c.pass)}};
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const {report} = await runIntervals(process.argv[2]);
  console.log(JSON.stringify(report,null,2));
  if (report.failures.length) process.exitCode=1;
}
