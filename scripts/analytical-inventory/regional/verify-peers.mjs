import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expected, input } from "./oracle.mjs";

const load = file => JSON.parse(readFileSync(file, "utf8"));
const [report, runtime] = process.argv.slice(2);
const results = load(report);
assert.equal(results.stats.unexpected, 0);
const matches = results.suites.flatMap(s=>s.specs).flatMap(s=>s.tests)
  .flatMap(t=>t.results).filter(r=>r.status==="passed")
  .flatMap(r=>r.attachments).filter(a=>a.name==="regional-inventory");
assert.equal(matches.length, 1);
const browser = JSON.parse(Buffer.from(matches[0].body,"base64"));
const engine = load(runtime);
assert.deepEqual(engine.failures, []);
const parents = new Map(input.locations);
assert.deepEqual(browser.upload.request.population, input.stock.filter(([day])=>day===1)
  .map(([,warehouse,lot,quantity])=>({warehouse,lot,quantity,region:parents.get(warehouse)})));
const texts = ["West / number 1: 6 items", 'West / "number 1": 6 items', "East / I: 2 items", "East / B: 0 items"];
assert.deepEqual(browser.names,texts);
assert.deepEqual(browser.text,texts);
assert.deepEqual(browser.navigation.map(pair=>pair[1]),texts);
assert.deepEqual(browser.navigation.map(pair=>pair[0]),["West / 1",'West / "number 1"','East / "I"','East / "B"']);
function geometry(marks, values) {
  assert.deepEqual(marks.map(m=>m.width),values.map(v=>v*expected.metricUnitsPerItem));
  assert.ok(marks.every(m=>Number.isFinite(m.left) && m.left===marks[0].left && m.height>0 && m.height===marks[0].height));
}
geometry(browser.geometry,[6,6,2,0]);
for (const name of ["day1","day2"]) {
  const ordered = [...expected[name]].sort((a,b)=>b[1]-a[1]);
  const rows = engine.cases[name].rows;
  assert.deepEqual(rows.map(r=>[r.key,r.keyType,r.region]),ordered.map(([k])=>[k,typeof k,parents.get(k)]));
  assert.deepEqual(rows.map(r=>r.text),name==="day1"?texts:["West / number 1: 8 items",...texts.slice(1)]);
  assert.ok(rows.every((r,i)=>r.labelVisible && (i===0 || r.labelY>rows[i-1].labelY) && r.metric.visible===(ordered[i][1]>0)));
  geometry(rows.map(r=>({...r.metric,left:r.metric.x})),ordered.map(([,v])=>v));
}
assert.deepEqual(engine.cases.readbackConsumer.rows.map(r=>[r.key,r.text,r.labelVisible,r.metric]),
  engine.cases.day2.rows.map(r=>[r.key,r.text,true,null]));
for (const [name,status] of [["mixedUnit","refused"],["capabilityLoss","unsupported"],["metricOnlyConsumer","unsupported"]]) {
  const panel = engine.cases[name];
  assert.ok(panel.visible && panel.rowCount===0 && panel.message.startsWith(status + ":"));
}
console.log(JSON.stringify({browser,engine:engine.engine,display:engine.display,
  observed:Object.fromEntries(["day1","day2","mixedUnit","capabilityLoss","metricOnlyConsumer","readbackConsumer"].map(k=>[k,engine.cases[k]]))},null,2));
