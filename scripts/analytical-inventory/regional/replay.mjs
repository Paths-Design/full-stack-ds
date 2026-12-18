import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { input, expected as e, digest, check, checks, controls, distinguishable, canonical } from "./oracle.mjs";
import { RelationalStructure } from "../../../packages/ds-codegen/src/analytical/relation-model.ts";
import { compareSnapshot } from "../../../packages/ds-codegen/src/analytical/inventory.ts";
import { resolveLookup } from "../../../packages/ds-codegen/src/analytical/bound-lookup.ts";
import { digestOf, LOOKUP_BASIS } from "../../../packages/ds-codegen/src/analytical/authority.ts";
import { denoteGraph, produceGraph, recoverGraph } from "../../../packages/ds-codegen/src/analytical/graph-projection.ts";
import { GraphViewFile } from "../../../packages/ds-codegen/src/analytical/graph-view-model.ts";
import { bindOperation, judgeOperation, enumerate, inducedClaims, evaluateOperation, lower } from "../../../packages/ds-codegen/src/analytical/projection.ts";

const raw = {};
const nominal = { transformation: "nominal" };
const key = { ...nominal, key: true };
const count = { transformation: "ratio", unit: { units: ["items"] }, additivity: { kind: "additive" } };
const relation = (grain, fields) => RelationalStructure.parse({ relations: { stock: { grain, fields } } });
const products = {grain:["id"],fields:{id:key,unit:nominal}};
const catalog = input.products.map(([id,unit])=>({id,unit}));
const unitBinding = {with:"products",field:"product",take:"unit",cardinality:"many-to-one",evidence:{kind:"compute"}};
function snapshot(day, stock = input.stock) {
  const result = resolveLookup({
    structure:{relations:{
      stock:{grain:["day","warehouse","product"],fields:{day:nominal,warehouse:key,product:nominal,quantity:count}},
      locations:{grain:["id"],fields:{id:key,region:nominal}}, products,
    }},
    from:"stock",slice:{field:"day",value:day},
    rows:{
      stock:stock.map(row=>Object.fromEntries(input.stockColumns.map((name,i)=>[name,row[i]]))),
      locations:input.locations.map(([id,region])=>({id,region})), products:catalog,
    },
    bindings:[{with:"locations",field:"warehouse",take:"region",cardinality:"many-to-one",evidence:{kind:"compute"}},unitBinding],
  });
  if (result.kind!=="selected") throw Error(JSON.stringify(result));
  return result;
}
raw.lookup = {basis:digestOf(LOOKUP_BASIS),day1:snapshot(1),day2:snapshot(2)};
const {structure,rows:one} = raw.lookup.day1;
const two = raw.lookup.day2.rows;
check("same result declaration",structure,raw.lookup.day2.structure);
for (const day of [1,2]) {
  const expected = input.stock.filter(row=>row[0]===day).map(([,w,p])=>[w,p]);
  const {matches} = raw.lookup["day"+day];
  check("location links day "+day,expected.map(path=>[path,path[0]]),matches.region);
  check("unit links day "+day,expected.map(path=>[path,path[1]]),matches.unit);
}
const request = { name: "regional", structure, relation: "stock", by: "warehouse", parent: "region",
  measure: "quantity", unitField: "unit", order: "descending", task: input.task, target: input.inventory };
function observe(name, population, status, changes = {}) {
  const result = compareSnapshot({ ...request, population, ...changes });
  raw[name] = result;
  check(name + " standing", status, result.status);
  if (status !== "selected") check(name + " no output", [], result.rows);
  return result.rows;
}
for (const [name, rows] of [["day1",one],["day2",two],["day2West",two]]) {
  const result = observe(name, rows, "selected", {structure:raw.lookup[name==="day1"?"day1":"day2"].structure,
    ...(name === "day2West" ? {filter:"West"} : {})});
  check(name + " binding", canonical(e[name]), canonical(result.map(r => [r.key,r.value])));
  check(name + " metric", canonical(e[name].map(([k,v]) => [k,v*e.metricUnitsPerItem])), canonical(result.map(r => [r.key,r.extent])));
  check(name + " unit", e.unit, raw[name].unit);
}
check("ordered day 2", e.navigationDay2Descending, raw.day2.rows.map(r=>r.key));
check("distinct peer readout", true, distinguishable(raw.day1.rows));
observe("absent", undefined, "unproven");
observe("empty", [], "empty");
observe("duplicate", [...one,one[0]], "refused");
observe("suppressed", one.map(r => r.warehouse === "B" ? {...r,quantity:null,nullKind:"suppressed"} : r), "unproven");
observe("missing", one.map(r => r.warehouse === "B" ? {warehouse:"B",product:"p",region:"East",unit:"items"} : r), "unproven");
observe("capabilityLoss", two, "unsupported", {target:{...input.inventory,channels:[]}});
observe("metricOnlyConsumer", two, "unsupported", {target:{...input.inventory,channels:["position","area"]}});
check("inventory requires readback","Target lacks supported readback",raw.metricOnlyConsumer.reason);
const textRows=observe("readbackConsumer", two, "selected", {target:{...input.inventory,channels:["position","text"]}});
check("readback without metric",canonical(e.day2),canonical(textRows.map(r=>[r.key,r.value])));
check("readback carries no metric",false,raw.readbackConsumer.metric);
observe("unknownUnit", two.map(r=>({...r,unit:undefined})), "unproven");
observe("invalidUnitBinding", two, "refused", {unitField:"warehouse"});
observe("renamedUnit", two.map(({unit,...r})=>({...r, denomination:unit})), "selected",
  {unitField:"denomination",structure:relation(["warehouse","product"],{warehouse:key,region:nominal,product:nominal,quantity:count,denomination:nominal})});
check("renamed unit preserves results",raw.day2.rows,raw.renamedUnit.rows);
observe("mixedUnit",snapshot(2,[...input.stock,[2,"B","m",1]]).rows,"refused");

const sum = (s, along) => bindOperation(s, { relation:"stock", field:"quantity", op:"sum", along });
const across = relation(["day","warehouse","product"], {day:nominal,warehouse:key,product:nominal,
  quantity:{...count,additivity:{kind:"semi-additive",nonAdditiveAlong:["day"]}}});
raw.across = judgeOperation(across,sum(across,["day","product"]));
check("stock over time", "refused", raw.across.kind);
const admitted = sum(structure,["product"]);
const judgment = judgeOperation(structure,admitted);
if (judgment.kind !== "admitted") throw new Error(JSON.stringify(judgment));
const all = Object.keys(e.programs);
for (const [name, channels, ids] of [
  ["both", input.inventory.channels, all], ["withoutArea",["position","text"],e.withoutArea],
  ["withoutText",["position","area"],e.withoutText], ["onlyPosition",["position"],e.onlyPosition]
]) {
  const enumeration = enumerate({structure,admitted,task:input.task,inventory:{...input.inventory,channels}});
  const programs = enumeration.retained.map(p=>({id:[p.coordinate,p.dimension,p.measure].join("|"),claims:inducedClaims(p,judgment.facts)}));
  const outputs = enumeration.retained.map(p=>lower(p,evaluateOperation(admitted,two)));
  raw[name] = { enumeration, programs, outputs };
  check(name+" support",true,enumeration.support.supported);
  const universe = channels.flatMap(d=>channels.filter(m=>m!==d).map(m=>["cartesian",d,m].join("|")));
  check(name+" rejected complement", universe.filter(id=>!ids.includes(id)).sort(),
    enumeration.refused.map(({program:p})=>[p.coordinate,p.dimension,p.measure].join("|")).sort());
  check(name+" unresolved",[],enumeration.undecided);
  check(name+" population",{considered:universe.length,excluded:0,disposed:universe.length},enumeration.population);
  check(name+" authority", ids.map(()=>[input.task,"zero","stock","quantity","sum",["product"],["warehouse"]]),
    enumeration.retained.map(p=>[p.task,p.baseline,p.operation.relation,p.operation.field,p.operation.op,p.operation.along,p.operation.resultGrain]));
  check(name+" membership",ids,programs.map(p=>p.id));
  for (const id of ids) check(name+" "+id,e.programs[id],programs.find(p=>p.id===id)?.claims ?? null);
  check(name+" lowering",ids.map(id=>id.endsWith("|text")?"readback":"metric"),outputs.map(o=>o.kind));
  for (const [i,id] of ids.entries()) {
    const metric = id.endsWith("|area");
    const output = outputs[i]?.output;
    check(name+" output "+id,canonical(e.day2.map(([k,v])=>[k,metric?v*e.metricUnitsPerItem:v])),
      canonical((output?.entries??[]).map(r=>[r.key,metric?r.extent:r.value])));
    if (metric) check(name+" scale",{unitsPerValue:e.metricUnitsPerItem,baseline:"zero"},output?.scale??null);
  }
}
raw.faults = controls(raw.both.programs);
check("truncated",e.truncatedLength,inducedClaims({...raw.both.enumeration.retained[0],measure:"length",baseline:"truncated"},judgment.facts));
const regions = relation(["region","warehouse","product"], {region:key, warehouse:nominal, product:nominal,quantity:count});
const rollup = sum(regions,["warehouse","product"]);
raw.regions = judgeOperation(regions,rollup);
if (raw.regions.kind==="admitted") raw.regions.result=evaluateOperation(rollup,two);
check("regional rollup", canonical(e.day2Regions), canonical((raw.regions.result?.groups??[]).map(g=>[g.key,g.value])));
check("regional admission","admitted",raw.regions.kind);
if (raw.regions.kind==="admitted") {
  raw.daily = [one,two].map(rows=>evaluateOperation(rollup,rows));
  check("daily totals",[14,16],raw.daily.map(r=>r.total));
  check("region history",[canonical([["West",12],["East",2]]),canonical(e.day2Regions)],
    raw.daily.map(r=>canonical(r.groups.map(g=>[g.key,g.value]))));
}

// Sum distinct transfer events by product. This is separate from the stronger
// claim of flow conservation, which a total cannot establish.
const transfers = input.transfers.map(([id,day,source,destination,product,quantity])=>
  ({id,day,source,destination,product,quantity}));
const events = RelationalStructure.parse({relations:{transfers:{
  grain:["product","id"],fields:{product:key,id:nominal,day:nominal,source:nominal,destination:nominal,quantity:count}
}}});
const transferSum = bindOperation(events,{relation:"transfers",field:"quantity",op:"sum",along:["id"]});
raw.transfers = judgeOperation(events,transferSum);
check("transfer admission","admitted",raw.transfers.kind);
check("transfer event keys",e.incidence.map(([id])=>id),transfers.map(r=>r.id));
raw.lookup.transfers = resolveLookup({structure:{relations:{...events.relations,products}},
  from:"transfers",rows:{transfers,products:catalog},bindings:[unitBinding]});
check("transfer units",[e.unit,e.unit],raw.lookup.transfers.rows?.map(r=>r.unit));
if (raw.transfers.kind==="admitted") {
  raw.transfers.result = evaluateOperation(transferSum,raw.lookup.transfers.rows);
  check("transfer total",e.transferTotal,raw.transfers.result.total);
  check("transfer product",[{"key":"p","value":e.transferTotal}],raw.transfers.result.groups);
}

const graphStructure = RelationalStructure.parse({relations:{
  locations:{grain:["id"],fields:{id:key}}, transfers:{grain:["id"],fields:{id:key,source:nominal,destination:nominal}}
}});
const binding = {nodes:{relation:"locations",keyField:"id"},edges:{relation:"transfers",fromField:"source",toField:"destination"}};
function graph(encode, change) {
  const rows = {locations:input.locations.map(([id])=>({id:encode(id)})),
    transfers:input.transfers.map(([id,,from,to])=>({id,source:encode(from),destination:encode(to)}))};
  if (change==="outside") rows.transfers[1].destination="outside";
  if (change==="missing") delete rows.locations;
  if (change==="empty") rows.transfers=[];
  const declared = GraphViewFile.parse({structure:graphStructure,rows,views:[{id:"GV_REGIONAL",binds:binding}]});
  try { return denoteGraph(declared.views[0].binds,declared); }
  catch(error) {
    if (!error.message.startsWith("the graph binding is refused:")) throw error;
    return {kind:"refused",reason:error.message};
  }
}
raw.nativeGraph = graph(x=>x);
check("typed graph", "denoted",raw.nativeGraph.kind);
if (raw.nativeGraph.kind === "denoted") {
  raw.representations = produceGraph(raw.nativeGraph.graph);
  for (const name of ["relational","incidence"]) {
    const output = raw.representations[name];
    const decoded = recoverGraph(JSON.parse(JSON.stringify(output)));
    check(name+" nodes",input.locations.map(([id])=>id),decoded.nodes);
    check(name+" endpoints",e.incidence.map(([,from,to])=>({from,to})),decoded.edges);
    check(name+" isolated",e.isolated,decoded.isolates);
  }
}
raw.encodedGraph = graph(JSON.stringify);
raw.invalidGraph = graph(JSON.stringify,"outside");
raw.missingGraph = graph(JSON.stringify,"missing");
raw.emptyGraph = graph(JSON.stringify,"empty");
check("encoded isolates",e.isolated,raw.encodedGraph.graph?.isolates.map(x=>JSON.parse(x))??null);
check("encoded endpoints",e.incidence.map(([,a,b])=>[a,b]),raw.encodedGraph.graph?.edges.map(r=>[JSON.parse(r.from),JSON.parse(r.to)])??null);
check("invalid endpoint",true,raw.invalidGraph.kind==="refused" && raw.invalidGraph.reason.includes("outside"));
check("missing universe","unproven",raw.missingGraph.kind);
check("all isolated",input.locations.map(([id])=>id),raw.emptyGraph.graph?.isolates.map(x=>JSON.parse(x))??null);
for (const task of ["distribution","change-over-time","flow"]) {
  raw[task]=enumerate({structure,admitted,task,inventory:input.inventory});
  if (!raw[task].support.supported) {
    check(task+" unavailable has no analytical verdicts",[],[
      ...raw[task].retained,...raw[task].refused,...raw[task].undecided
    ]);
  }
}
const hashes = Object.fromEntries(["oracle.mjs","replay.mjs"].map(file=>[file,
  createHash("sha256").update(readFileSync(new URL(file,import.meta.url))).digest("hex")]));
const failures = checks.filter(c=>!c.pass);
console.log(JSON.stringify({revision:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  runtime:process.version,digest,hashes,input,raw,checks,failures,
  unverified:["discovery of composite views","bin membership","flow conservation and projected edge identity","temporal continuity","runtime peers checked separately by verify-peers.mjs"]},null,2));
if(failures.length) process.exitCode=1;
