// Consume a fresh Playwright JSON report. Keep browser observations, the
// received carrier and Godot control state as three independent checks.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual as same } from "node:util";
import { inventoryCases } from "../cases.ts";

const [reportPath, destination, executable] = process.argv.slice(2);
assert(reportPath && destination && executable, "Pass Playwright JSON, a fresh directory and the Godot executable");
const digest = value => createHash("sha256").update(value).digest("hex");
const git = (...args) => execFileSync("git",args,{encoding:"utf8"}).trim();
const bytes = readFileSync(reportPath);
const report = JSON.parse(bytes);
assert.equal(report.stats.unexpected,0);
assert.equal(report.stats.flaky,0);
const runs = report.suites.flatMap(s=>s.specs)
  .filter(s=>s.title==="bound stock upload preserves typed associations through rebind and recovery")
  .flatMap(s=>s.tests).flatMap(t=>t.results);
assert.deepEqual(runs.map(r=>r.status),["passed"]);
function attachment(name) {
  const found = runs[0].attachments.filter(a=>a.name===name);
  assert.equal(found.length,1,name);
  return JSON.parse(Buffer.from(found[0].body,"base64").toString());
}
const predictions = readFileSync(new URL("web-expected.json",import.meta.url));
assert.equal(digest(predictions),"9277f848aa9e18c2cf97fc72eaf9f44b2fcfe8ef968574c0f1e112ab64cd425f");
const {cases,input} = JSON.parse(predictions);
const summary = {
  observerRevision:git("rev-parse","HEAD"),changes:git("status","--short"),
  browserReport:digest(bytes), predictions:digest(predictions), runs:{}, failures:[],
};
mkdirSync(destination);
const base = inventoryCases();
const path = name => resolve(destination,name);
const controls = {
  width:r=>{r.rows[0].extent+=2;},
  identity:r=>{r.rows[1].key=r.rows[0].key;},
  readbackMetric:r=>{r.metric=true;},
  quantity:r=>{r.rows[0].value+=1;},
};
for (const name of [...Object.keys(cases),...Object.keys(controls)]) {
  const control = Object.prototype.hasOwnProperty.call(controls,name);
  const source = control ? (name==="readbackMetric"?"readback":"alternate") : name;
  const plan = cases[source];
  const exchange = attachment(source+"-exchange");
  const browser = attachment(source+"-observed");
  assert.equal(browser.standing.split(" · ")[0],plan.status);
  assert.deepEqual(browser.geometry.map(m=>m.width),plan.widths??[]);
  assert.deepEqual(browser.text,plan.names??[]);
  assert.deepEqual(browser.navigation.map(pair=>pair[1]),plan.names??[]);
  if (plan.status==="selected") {
    assert.deepEqual(browser.visible.headers,["Region","Location key","Stock (items)"]);
    assert.deepEqual(browser.visible.cells,plan.keys.flatMap((k,i)=>["West",JSON.stringify(k),String(plan.values[i])]));
    assert.deepEqual(browser.visible.sentences,plan.names);
    assert.deepEqual(browser.visible.scale,plan.widths.length?["2 CSS px per unit · items"]:[]);
    assert.deepEqual(browser.navigation.map(pair=>pair[0]),plan.keys.map(k=>"West / "+JSON.stringify(k)));
    assert.deepEqual(browser.geometry.map(m=>m.name),plan.widths.length?plan.names:[]);
    assert(browser.geometry.every(m=>m.visible && m.height>0 && m.height===browser.geometry[0].height &&
      m.left===browser.geometry[0].left));
  } else assert.deepEqual(browser.cells,[]);
  if (source==="warehouse" || source==="recovered") assert.deepEqual(exchange.request,input);
  if (source==="alternate") assert.deepEqual(exchange.request,{...input,snapshot:{...input.snapshot,locationField:"alternate"}});
  if (source==="ambiguousInput") {
    assert.equal(exchange.status,400);
    assert.equal(exchange.response.kind,"refused");
    assert.equal(exchange.response.result,undefined);
    continue;
  }
  assert.equal(exchange.status,200);
  assert.equal(exchange.response.kind,"selection");
  const result = structuredClone(exchange.response.result);
  if (control) controls[name](result);
  // The existing observer requires its own controls and a unique name per
  // carrier. Each process gets one intact regional result after those controls.
  const file = path(name+".json");
  writeFileSync(file,JSON.stringify([...base,result]));
  const received = JSON.parse(readFileSync(file)).at(-1);
  assert.equal(same(received,exchange.response.result),!control);
  const output = path(name+"-observed.json");
  const args = ["--headless","--path","scripts/analytical-inventory/godot","--script","res://verify.gd","--",file,output];
  const run = spawnSync(executable,args,{encoding:"utf8",timeout:30000});
  writeFileSync(path(name+".log"),String(run.stdout)+String(run.stderr));
  if (run.error) throw run.error;
  assert.equal(run.status,0,run.stderr);
  const observed = JSON.parse(readFileSync(output));
  assert.deepEqual(observed.failures,[]);
  const view = observed.cases[received.name];
  const selected = plan.status==="selected";
  const carrierMatches = received.task==="magnitude-comparison" && received.status===plan.status &&
    received.metric===Boolean(plan.widths?.length) &&
    same(received.choices,selected?(plan.widths.length?["metric","readback"]:["readback"]):[]) &&
    (selected ? received.unit==="items" && received.scale===2 && received.rows.every(r=>r.region==="West") &&
      same(received.rows.map(r=>r.value),plan.values) &&
      same(received.rows.map(r=>r.key),plan.keys) && same(received.rows.map(r=>r.text),plan.names) &&
      same(received.rows.map(r=>r.extent),plan.widths.length?plan.widths:plan.values.map(()=>0))
      : received.rows.length===0);
  const viewMatches = selected ?
    same(view.rows.map(r=>r.key),plan.keys) && same(view.rows.map(r=>r.keyType),plan.keys.map(k=>typeof k)) &&
    same(view.rows.map(r=>r.text),plan.names) &&
    same(view.rows.flatMap(r=>r.metric?[r.metric.width]:[]),plan.widths) &&
    view.rows.every((r,i)=>r.labelVisible && r.region==="West" && (!i||r.labelY>view.rows[i-1].labelY) &&
      (!r.metric||r.metric.visible && r.metric.height>0 && r.metric.x===view.rows[0].metric.x &&
        r.metric.height===view.rows[0].metric.height))
    : view.visible && view.rowCount===0 && view.message===plan.status+": "+received.reason;
  summary.runs[name] = {
    args,exit:run.status,engine:observed.engine,display:observed.display,control,carrierMatches,viewMatches,
    responseDigest:digest(JSON.stringify(exchange.response.result)),loadedDigest:digest(JSON.stringify(received)),view,
  };
  if (carrierMatches===control || (!control && !viewMatches) || (control && name!=="quantity" && viewMatches))
    summary.failures.push(name);
  console.log(name,run.status,{carrierMatches,viewMatches});
}
writeFileSync(path("summary.json"),JSON.stringify(summary,null,2));
assert.deepEqual(summary.failures,[]);
