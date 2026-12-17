// Usage: node run.mjs <tsx loader path> <evidence directory> [Godot executable]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [loader, destination, godot] = process.argv.slice(2);
assert(loader && destination, "Pass the tsx ESM loader file and a fresh evidence directory");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const dir = resolve(destination);
mkdirSync(dir);
const path = name => resolve(dir,name);
const read = name => JSON.parse(readFileSync(path(name),"utf8"));
const digest = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const runs = [];
function run(name,command,args,expected=0) {
  const child = spawnSync(command,args,{cwd:root,encoding:"utf8",maxBuffer:32*1024*1024});
  if(child.error) throw child.error;
  const output = name + (name==="measure"?".jsonl":name==="godot-engine"?".txt":".json");
  writeFileSync(path(output),child.stdout);
  writeFileSync(path(name+".log"),child.stderr);
  const receipt = {name,command,args,status:child.status,signal:child.signal,expected,sha256:digest(path(output))};
  runs.push(receipt);
  writeFileSync(path("receipt.json"),JSON.stringify(runs,null,2));
  console.log(JSON.stringify(receipt));
  assert.equal(child.status,expected,child.stderr);
}
const script = "scripts/analytical-inventory/regional/";
const node = process.execPath;
const args = ["--import",resolve(loader)];
run("replay",node,[...args,script+"replay.mjs"]);
const baseline = read("replay.json");
assert.deepEqual(baseline.failures,[]);
for(const [name,flags] of [["intact",["--intact"]],["claim",[]],["selection",["--selection"]]]) {
  run(name,node,[...args,script+"mutate.mjs",...flags],name==="intact"?0:1);
  const observed = read(name+".json");
  if(name==="intact") assert.deepEqual(observed,baseline);
  else {
    const failed = observed.failures.map(c=>c.name);
    assert.ok(failed.includes(name==="claim"?"both cartesian|position|area":"both membership"));
    assert.ok(failed.includes("day2 metric")===(name==="selection"));
  }
}
if(godot) {
  const browser = resolve(root,"tmp/analytical-browser-proof/baseline-report.json");
  run("measure",node,[...args,"scripts/analytical-inventory/measure.ts",path("stock.json")]);
  const carriers = read("stock.json");
  for(const name of ["day1","day2","mixedUnit","capabilityLoss","readbackConsumer","metricOnlyConsumer"])
    carriers.push({...baseline.raw[name],name});
  writeFileSync(path("carriers.json"),JSON.stringify(carriers,null,2));
  run("godot-engine",godot,["--headless","--path","scripts/analytical-inventory/godot","--script","res://verify.gd","--",path("carriers.json"),path("godot.json")]);
  run("peers",node,[script+"verify-peers.mjs",browser,path("godot.json")]);
  writeFileSync(path("sources.json"),JSON.stringify({revision:baseline.revision,fixture:baseline.digest,
    browserReport:digest(browser),godotReport:digest(path("godot.json")),carriers:digest(path("carriers.json"))},null,2));
} else console.log("No Godot executable supplied. Runtime peer comparison was skipped.");
