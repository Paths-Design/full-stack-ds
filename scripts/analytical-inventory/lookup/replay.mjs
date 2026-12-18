import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as same } from "node:util";

const bytes = readFileSync(new URL("expected.json", import.meta.url));
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "5b38e52b53e43e807f3ff4f74151aa5c60ba61bfb8b567952a22cec79ae6a45c")
  throw Error("Changed lookup expectations");
const plan = JSON.parse(bytes);
const git = (...args) => execFileSync("git", args, {encoding:"utf8"}).trim();
const report = {revision:git("rev-parse","HEAD"), changes:git("status","--short"), digest, cases:{}, failures:[]};
const { resolveLookup, distinctLookupCount } = await import("../../../packages/ds-codegen/src/analytical/bound-lookup.ts");
const nominal = { transformation:"nominal" };
const key = {...nominal, key:true};
const count = { transformation:"ratio", unit:{units:["items"]}, additivity:{kind:"additive"} };
for (const fixture of [plan, plan.holdout]) {
  const {left,right,cases} = fixture;
  const columns = fixture === plan ? ["item","primary_id","alternate_id","other_id"] : ["parcel","west","east"];
  const id = columns[0];
  const structure = {relations:{
    orders:{grain:[id], fields:Object.fromEntries(columns.map(c=>[c,c===id?key:nominal]))},
    sites:{grain:["site"], fields:{site:key, stock:count}},
  }};
  const rows = {
    orders:left.map(row=>Object.fromEntries(columns.map((c,i)=>[c,row[i]]))),
    sites:right.map(([site,stock])=>({site,stock})),
  };
  for (const [name,index,injective,complete,links,expected] of cases) {
    const result = resolveLookup({structure,rows,from:"orders",bindings:[{
      with:"sites",field:columns[index],take:"stock",cardinality:injective?"one-to-one":"many-to-one",
      evidence:{kind:"supplied",complete,links:links?.map(([item,site])=>[[item],site])},
    }]});
    const actual = [result.kind];
    if (result.kind === "selected") {
      actual.push(...result.rows.map(row=>row.stock),distinctLookupCount(result,"stock"));
      const wanted = left.map(row=>[[row[0]],row[index]]);
      if (!same(result.matches.stock,wanted) || !same(result.rows.map(row=>row[id]),left.map(r=>r[0])))
        report.failures.push(name+" association");
    } else if ("rows" in result || "matches" in result) report.failures.push(name+" stale output");
    report.cases[name]={expected,actual,result};
    if (!same(expected,actual)) report.failures.push(name);
  }
}
console.log(JSON.stringify(report,null,2));
if (report.failures.length) process.exitCode=1;
