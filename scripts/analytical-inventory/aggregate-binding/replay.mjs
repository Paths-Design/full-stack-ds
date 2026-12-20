import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { loadOracle } from "../../../packages/ds-codegen/src/analytical/necessity.ts";
import { judge } from "../../../packages/ds-codegen/src/analytical/engines.ts";
import { loadIntervalView, deriveIntervals } from "../../../packages/ds-codegen/src/analytical/interval-view.ts";
import * as projection from "../../../packages/ds-codegen/src/analytical/projection.ts";

const bytes = readFileSync(new URL("./expected.json", import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "d228224dd11f4d76faa33438c68dee1580d95afc41a7bbdbc823e8f09c3ee998") throw Error("Prediction drift");
const e = JSON.parse(bytes);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const changes = git("status", "--short");
const oracle = loadOracle();
const f = structuredClone(oracle.fixtures.get(e.basis));
const { structure } = f;
const { bindOperation, judgeOperation, evaluateOperation, enumerate, lower, EXPERIMENT_TARGET } = projection;
const observations = {};
const failures = [];
function check(label, actual, expected) {
  if (!isDeepStrictEqual(actual, expected)) failures.push({ label, actual, expected });
}
function attempt(fn) {
  try { return fn(); } catch (error) { return { error: error.message }; }
}
const single = structuredClone(f);
const rel = single.structure.relations.stock;
delete rel.fields.product;
rel.grain = ["date"];
const sum = single.assertions[0];
delete sum.along;
check("input", oracle.validate(single), []);
observations.direct = judge(single.structure, [sum]);
check("direct finding", observations.direct.diagnostics.map(d => [d.subject,d.code]), [["stock.on_hand",e.dateSum]]);
const additive = structuredClone(single.structure);
additive.relations.stock.fields.on_hand.additivity = { kind:"additive" };
for (const [name, source] of [["stock",single.structure],["additive",additive]]) {
  const result = attempt(() => bindOperation(source, sum));
  observations[name + "Omitted"] = result;
  check(name + " omitted", result.error?.includes("explicit along"), true);
}
const read = bindOperation(single.structure, { ...sum, along:[] });
const rows = e.daily.map(({key,value}) => ({ date:key, on_hand:value }));
const huge = rows.map(r => ({ ...r, on_hand:Number.MAX_VALUE }));
const product = bindOperation(structure, f.assertions[0]);
const date = bindOperation(structure, { ...sum, along:["date"] });
observations.date = judgeOperation(structure, date);
check("date rollup", observations.date.causes, [e.dateSum]);
for (const [name,source,op,population] of [["read",single.structure,read,rows],["product",structure,product,e.stock]]) {
  const judgment = judgeOperation(source,op);
  const result = evaluateOperation(op,population);
  const outputs = enumerate({structure:source, admitted:op, task:"magnitude-comparison", inventory:EXPERIMENT_TARGET})
    .retained.map(program => lower(program,result,2));
  observations[name] = { judgment,result,outputs };
  check(name + " admitted", judgment.kind,"admitted");
  check(name + " result",result,{grain:["date"],groups:e.daily});
  for (const [kind,entries] of [["readback",e.daily],["metric",e.metric]])
    check(name + " " + kind, outputs.find(o => o.kind===kind)?.output.entries,entries);
}
observations.largeRead = attempt(() => evaluateOperation(read,huge));
check("finite observations",observations.largeRead.groups?.map(g=>g.value),[Number.MAX_VALUE,Number.MAX_VALUE]);
const total = (s,o,r) => attempt(() => projection.evaluateWithTotal(s,o,r));
observations.stockTotal = total(structure,product,e.stock);
observations.additiveTotal = total(additive,read,rows);
observations.overflow = total(additive,read,huge);
check("forbidden total", observations.stockTotal.causes, [e.stockTotal]);
check("control",observations.additiveTotal.result?.total,e.additiveControlTotal);
check("overflow",observations.overflow.kind,"refused");
const view = loadIntervalView();
observations.interval = deriveIntervals(view);
check("interval", observations.interval.total,e.regional.days[1]);
view.structure.relations.stock.fields.quantity.additivity.nonAdditiveAlong = ["warehouse"];
observations.blockedInterval = deriveIntervals(view);
check("entity restriction",observations.blockedInterval.kind,"refused");
check("entity finding",observations.blockedInterval.reason?.includes(e.stockTotal),true);
check("revision",git("rev-parse","HEAD"),revision);
check("changes",git("status","--short"),changes);
console.log(JSON.stringify({revision,changes,digest,observations,failures},null,2));
if (failures.length) process.exitCode = 1;
