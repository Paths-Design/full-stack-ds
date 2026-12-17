// node interval-godot.mjs <projection.json> <new directory> <Godot binary>
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as same } from "node:util";
import { strict as assert } from "node:assert";

const [input,destination,binary]=process.argv.slice(2);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
function frozen(name,digest) {
  const bytes=readFileSync(new URL(name,import.meta.url));
  assert.equal(sha(bytes),digest);
  return JSON.parse(bytes);
}
const expected=frozen("interval-godot.json","ff27daa47ec6207d7047c16f2b02905dd416fd2d2f6ff63dbd81ed87013e9f46");
const spec=frozen("interval-programs.json","ca22e372a3aa724ef20ee780b51a5c6b1ff935636089d1b75aa3bf371d5fbf64");
const domain=frozen("distribution.json","df346390aeaf6c22a40c5ed28e02f494c6b97c44f011da2d291b88b18cf4d949");
const bytes=readFileSync(input);
const report=JSON.parse(bytes);
const browserBytes=readFileSync(join(dirname(input),"observations.json"));
const browser=JSON.parse(browserBytes);
assert.deepEqual(browser.failures,[]);
assert.deepEqual(browser.origin,report.origin);
assert.deepEqual(report.failures,[]);
assert.equal(report.origin.authority.revision,report.origin.observer.revision);
assert.equal(report.origin.authority.changes+report.origin.observer.changes,"");
const path=name=>join(resolve(destination),name);
mkdirSync(resolve(destination));
const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim();
const save=(name,body)=>writeFileSync(path(name),JSON.stringify(body,null,2));
const cases=[];
for(const name of [...Object.keys(expected.cases),"shift","swap","hidden","stale"]) {
  let outputs;
  if(name==="missingLowerer")outputs=[report.controls.missingLowerer];
  else if(name==="replaced"||name==="stale")outputs=report.cases.noExtent.outputs.map(x=>x.output);
  else if(name==="equalWidthsCount")outputs=report.scenarios.equalWidths.filter(x=>x.quantity!=="density").map(x=>x.output);
  else if(report.cases[name])outputs=report.cases[name].outputs.map(x=>x.output);
  else if(report.collisions[name])outputs=Object.values(report.collisions[name].outputs);
  else outputs=(report.scenarios[name]??report.scenarios.original).map(x=>x.output);
  cases.push({name,outputs,gap:name==="residue"?12:4});
}
save("inputs.json",cases);
const result=spawnSync(binary,["--headless","--path","scripts/analytical-inventory/godot","--script","res://interval_verify.gd","--",path("inputs.json"),path("observations.json")],{encoding:"utf8",timeout:60000});
writeFileSync(path("engine.log"),result.stdout+"\n"+result.stderr);
if(result.error)throw result.error;
if(result.status!==0||/SCRIPT ERROR|ERROR:/.test(result.stderr))throw Error("Inspect "+path("engine.log"));
const {version,observed}=JSON.parse(readFileSync(path("observations.json")));
const failures=[];
function check(name,condition) { if(!condition)failures.push(name); }
function rows(name) {
  const equal=name==="equalWidths";
  const {cuts,closure}=equal?{cuts:spec.cases.equalWidths.cuts,closure:"left-closed"}:domain.inputs[name]??domain.inputs.original;
  const groups=equal?spec.cases.equalWidths.members:name==="exchanged"?[["I"],["B"],[1,"number 1"]]:(domain.expected[name]??domain.expected.original).members;
  return groups.map((keys,i)=>{
    const interval=(closure==="left-closed"?"[":"(")+cuts[i]+", "+cuts[i+1]+(closure==="left-closed"?")":"]")+" items";
    return [interval,String(keys.length),keys.length/(cuts[i+1]-cuts[i])+" locations / items",JSON.stringify(keys)];
  });
}
function metric(obs,name) {
  if(!name)return obs.bars.length===0&&!obs.labels.Horizontal&&!obs.labels.Vertical;
  const count=name==="equalWidthsCount";
  const unit=count?"locations":"locations / items";
  const lines=rows(count?"equalWidths":name);
  const shape=spec.geometry[name];
  return obs.labels.Horizontal==="items · 24 px per unit"&&obs.labels.Vertical===unit+" · 120 px per unit"&&
    obs.bars.length===shape.length&&obs.bars.every((bar,i)=>{
      const label=obs.labels["Value"+(i+1)];
      const prefix=lines[i][0]+" · ";
      return same(bar,[...shape[i],0,lines[i][0]])&&label.startsWith(prefix)&&label.endsWith(" "+unit)&&
        Math.abs(Number(label.slice(prefix.length,-unit.length-1))-shape[i][2]/120)<1e-6;
    });
}
function table(obs,name) {
  if(!name)return obs.lines.length===0&&obs.focus.length===0;
  const lines=rows(name);
  return obs.visible&&same(obs.lines,[expected.header,...lines])&&same(obs.focus,lines.map(row=>row[0]));
}
function treeMatches(obs,[plot,readback,status]) {
  const label=["Label",[]];
  const tree=[];
  if(plot) {
    const marks=spec.geometry[plot].map(()=>["ColorRect",[]]);
    tree.push(label,label,["Control",marks],...marks.map(()=>label));
  }
  if(readback) {
    const lines=[expected.header,...rows(readback)];
    tree.push(["VBoxContainer",lines.map(cells=>["HBoxContainer",cells.map(()=>label)])]);
  }
  if(status)tree.push(label);
  return same(obs.tree,tree);
}
for(const [name,[plot,readback,status]] of Object.entries(expected.cases)){
  const obs=observed[name];
  check(name+" complete child inventory",treeMatches(obs,expected.cases[name]));
  check(name+" metric",metric(obs,plot));
  check(name+" table",table(obs,readback));
  check(name+" visible and no stale output",obs.visible&&obs.labels.Disposition===status&&
    Object.keys(obs.labels).length===(plot?2+spec.geometry[plot].length:status?1:0));
  const peer=browser.captures[name==="replaced"?"noExtent":name];
  check(name+" shared rectangle geometry",same(obs.bars.map(b=>b.slice(0,4)),
    peer.geometry.map(b=>[b.left,b.width,b.height,b.bottom])));
  check(name+" shared body and headings",same(obs.lines,peer.rows.length?[peer.headers,...peer.rows]:[]));
  if(peer.navigation)check(name+" shared reachable intervals",same(obs.focus,peer.navigation));
  if(status)check(name+" shared status",status===peer.text);
}
const {original,residue,swap,shift,hidden}=observed;
check("stale control distinguishable",same(observed.stale.tree,[["Label",[]],["ColorRect",[]]])&&
  !treeMatches(observed.stale,expected.cases.replaced)&&same({...observed.stale,tree:observed.replaced.tree},observed.replaced));
check("spacing",original.positions.length===4&&residue.positions.length===4&&residue.positions.every((y,i)=>y-residue.positions[0]===original.positions[i]-original.positions[0]+8*i));
check("baseline",same(shift.bars[0],[0,48,60,-8,"[0, 2) items"])&&!metric(shift,"original")&&table(shift,"original"));
check("membership",!table(swap,"original")&&table(swap,"exchanged")&&metric(swap,"original"));
check("hidden",same(hidden.lines,original.lines)&&!hidden.visible&&!table(hidden,"original")&&metric(hidden,"original"));
const receipt={revision:git("rev-parse","HEAD"),changes:git("status","--short"),source:report.origin.authority.revision,
  projectionDigest:sha(bytes),browserDigest:sha(browserBytes),inputsDigest:sha(readFileSync(path("inputs.json"))),version,engineExit:result.status,failures};
save("receipt.json",receipt);
console.log(JSON.stringify(receipt));
if(failures.length)process.exitCode=1;
