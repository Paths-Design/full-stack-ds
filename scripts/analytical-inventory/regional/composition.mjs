import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual as same } from "node:util";
import { deriveIntervals, loadIntervalView } from "../../../packages/ds-codegen/src/analytical/interval-view.ts";
import { enumerateIntervals } from "../../../packages/ds-codegen/src/analytical/interval-projection.ts";
import * as current from "../../../packages/ds-codegen/src/analytical/projection.ts";

const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim();
const digest=url=>createHash("sha256").update(readFileSync(url)).digest("hex");
const plan=new URL("./composition.json",import.meta.url);
const fixture=new URL("../../../packages/ds-contracts/analytical-fixtures/interval-view.json",import.meta.url);
if(digest(plan)!=="f6bdb77f8b90bc02aabbbc84b1ec9389606ba7cdfba22cce9c9c7d4406d28f03"||
   digest(fixture)!=="3302fcd15c32ac75d4af97c67ba829e3b5d9b7b04fe19f47941c875e42c06291")throw Error("Frozen comparison inputs changed");
const spec=JSON.parse(readFileSync(plan));
const moduleURL=new URL("../../../packages/ds-codegen/src/analytical/interval-composition.ts",import.meta.url);
const engine=existsSync(moduleURL)?await import(moduleURL.href):current;
const target={id:"trial",spaces:["cartesian","tabular"],channels:["position","length","text"]};
const cases={},failures=[];
const check=(name,condition)=>{if(!condition)failures.push(name);};
const observations={revision:git("rev-parse","HEAD"),changes:git("status","--short"),digest:digest(plan),
  available:typeof engine.discoverIntervalFacets==="function",cases,failures};
const atomMap=new Map(Object.entries(spec.atoms).map(([key,value])=>[value,key]));
function key(program){
  const atom=atomMap.get(program.atom);
  const policy=Object.keys(spec.policies).find(k=>same(spec.policies[k],program.policy));
  return atom+":"+policy;
}
function claims(id){
  const [atom,policy]=id.split(":");
  const c=spec.claims;
  return [...c.common,...(atom==="T"?c.rows:[]),...(policy[0]==="S"?c.position:[]),
    ...(policy[1]==="S"?c.length:[]),...(policy==="SS"?c.metric:[])].sort();
}
function observe(output,reference,keys) {
  if(output?.kind!=="facet"||!same(output.panels.map(p=>p.at),keys))return false;
  return output.panels.every(({output:o},i)=>{
    const rectangles=reference.rectangles[i];
    if(o.kind==="metric")return o.scaleX===24&&o.scaleY===120&&o.label==="locations / items"&&
      same(o.bars.map(b=>[b.left,b.width,b.height]),rectangles);
    return o.kind==="readback"&&same(o.columns,specHeader)&&
      same(o.rows,reference.members[i].map((members,j)=>{
        const [x,width]=rectangles[j];
        return ["["+x/24+", "+(x+width)/24+") items",String(members.length),
          String(members.length/(width/24))+" locations / items",JSON.stringify(members)];
      }));
  });
}
const specHeader=["Interval","Count (locations)","Density","Members"];
for(const [name,[status,size,accepted]] of Object.entries(spec.cases)){
  const a=loadIntervalView(),b=loadIntervalView(), inventory=structuredClone(target);
  a.binds.source.at=1;
  const task=({inspect:"inspect",totalChange:"total-change",unsupported:"trend"})[name]??"compare";
  switch(name){
    case "equalWidths": a.intervals.cuts=b.intervals.cuts=[0,3,6,9];break;
    case "unfamiliar": a.intervals.cuts=b.intervals.cuts=spec.unfamiliar.cuts;break;
    case "noExtent": inventory.channels=["position","area"];break;
    case "metricOnly": inventory.channels=["length","position"];break;
    case "readbackOnly": inventory.channels=["text"];break;
    case "shuffled": for(const rows of Object.values(b.rows))rows.reverse();break;
    case "typedSnapshots":
      for(const row of b.rows.stock)if(row.day===2)row.day="1";
      b.binds.source.at="1";break;
    case "changedClosure":
      a.intervals.cuts=b.intervals.cuts=[-1,2,6,9];b.intervals.closure="right-closed";break;
    case "changedCuts": b.intervals.cuts=[0,1,6,9];break;
    case "changedUnit":
      b.structure.relations.stock.fields.quantity.unit.units=["pieces"];
      for(const row of b.rows.products)if(row.unit==="items")row.unit="pieces";break;
    case "changedBinding":
      b.structure.relations.stock.fields.other=b.structure.relations.stock.fields.quantity;
      for(const row of b.rows.stock)row.other=row.quantity;
      b.binds.source.measure="other";break;
    case "changedParent": b.rows.locations[0].region="North";break;
    case "changedKeyType":
      b.rows.locations[0].id="1";
      for(const row of b.rows.stock)if(row.warehouse===1)row.warehouse="1";
      for(const row of b.rows.lots)if(row.site===1)row.site="1";break;
    case "changedRoster":
      b.rows.products.push({id:"r",unit:"items"});
      for(const row of b.rows.stock)if(row.product==="q")row.product="r";
      for(const row of b.rows.lots)if(row.sku==="q")row.sku="r";break;
    case "duplicateSnapshot": b.binds.source.at=1;break;
    case "missingRoster": delete b.rows.lots;break;
    case "missingCuts": delete b.intervals.cuts;break;
    case "missingAndInvalid": delete a.rows.lots;b.intervals.cuts=[0,0,9];break;
  }
  const parts=(name==="reverseOrder"?[b,a]:[a,b]).map(deriveIntervals);
  const atomic=parts.map(p=>enumerateIntervals(p,inventory).decisions.filter(d=>d.accepted).map(d=>d.quantity));
  const row=cases[name]={task,parts,atomic};
  check(name+" operands",same(parts.map(p=>p.kind),spec.operands[name]??spec.operands.default));
  if(name==="changedRoster"){
    const original=cases.original.parts[1];
    row.collision={sameResult:same(original,parts[1]),sameBins:same(original.bins,parts[1].bins),sameGroups:same(original.groups,parts[1].groups)};
    check("roster distinction survives qualification",!row.collision.sameResult&&row.collision.sameBins&&row.collision.sameGroups);
  }
  if(!observations.available)continue;
  const search=engine.discoverIntervalFacets(parts,inventory,task);
  row.search=search;
  const selected=search.decisions.filter(d=>d.accepted);
  if(name==="totalChange")check("identify missing claim",search.unmet==="exact-total-change");
  check(name+" standing",search.status===status&&same(search.operands,spec.operands[name]??spec.operands.default));
  check(name+" exact selection",search.decisions.length===size&&same(selected.map(key).sort(),[...accepted].sort()));
  if(size){
    const all=["D","C"].slice(0,name==="equalWidths"?2:1).flatMap(c=>["SS","SF","FS","FF"].map(p=>c+":"+p));
    const ids=name==="readbackOnly"?["T:rows"]:name==="metricOnly"?all:[...all,"T:rows"];
    check(name+" product",same(search.decisions.map(key).sort(),ids.sort()));
    check(name+" claims",search.decisions.every(d=>same([...d.claims].sort(),claims(key(d)))));
  }
  if(["original","unfamiliar","reverseOrder","typedSnapshots"].includes(name)){
    const ref=spec[name]??spec.original;
    const keys=name==="reverseOrder"?[2,1]:name==="typedSnapshots"?[1,"1"]:[1,2];
    row.outputs=selected.map(d=>engine.realizeIntervalFacet(parts,inventory,task,d.atom,d.policy,parts.map(()=>spec.scales)));
    check(name+" realization",row.outputs.length===2&&row.outputs.every(o=>observe(o,ref,keys))&&
      same(row.outputs.map(o=>o.panels[0].output.kind).sort(),["metric","readback"]));
    if(name==="original"){
      check("totals witnessed",same(parts.map(p=>p.total),ref.totals));
      // Hold both snapshot identities fixed. Day two loses two items within
      // the same interval, changing total change from +2 to zero.
      const alternative=structuredClone(b);
      alternative.rows.stock.find(r=>r.day===2&&r.warehouse===1&&r.product==="p").quantity=3;
      const neighbor=deriveIntervals(alternative);
      const other=selected.map(d=>engine.realizeIntervalFacet([parts[0],neighbor],inventory,task,d.atom,d.policy,[spec.scales,spec.scales]));
      row.lossWitness={totals:[parts[0].total,neighbor.total],outputs:other};
      check("same labeled peers despite a different change",same(row.lossWitness.totals,[14,14])&&same(row.outputs,other));
      check("loss carried to both peers",row.outputs.length===2&&row.outputs.every(o=>o.loss?.includes("exact-total-change")));
      const controls=row.controls={};
      for(const o of row.outputs){
        const copy=structuredClone(o);
        copy.panels.reverse();
        check("detect swapped partitions",!observe(copy,ref,keys));
        if(o.panels[0].output.kind==="readback"){
          const mislabeled=structuredClone(o);
          mislabeled.panels[0].output.columns[1]="Average";
          check("detect mislabeled count",!observe(mislabeled,ref,keys));
        }
      }
      const lower=(ps,t,p,scales,request="compare")=>engine.realizeIntervalFacet(ps,t,request,spec.atoms.D,p,scales);
      const scales=[spec.scales,{x:24,y:60}];
      controls.shared=lower(parts,inventory,spec.policies.SS,scales);
      controls.free=lower(parts,inventory,spec.policies.SF,scales,"inspect");
      controls.copy=lower(structuredClone(parts),inventory,spec.policies.SS,[spec.scales,spec.scales]);
      controls.loss=lower(parts,{...inventory,channels:["text"]},spec.policies.SS,[spec.scales,spec.scales]);
      check("selection guards",["copy","loss","shared"].every(k=>controls[k].kind==="unavailable")&&
        controls.free.kind==="facet"&&controls.free.panels[1].output.bars[0].height===30);
    }
  }
}
check("discovery entry point",observations.available);
console.log(JSON.stringify(observations,null,2));
if(failures.length)process.exitCode=1;
