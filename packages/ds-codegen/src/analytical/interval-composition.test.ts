import { expect, it } from "vitest";
import { deriveIntervals, loadIntervalView } from "./interval-view.js";
import { discoverIntervalFacets as search, realizeIntervalFacet as lower } from "./interval-composition.js";
import type { TargetInventory } from "./projection.js";

const target: TargetInventory = {id:"neutral",spaces:["cartesian","tabular"],channels:["position","length","text"]};
const metric = "cartesian|position|length|density|zero";
const table = "tabular|text|text|count+density|none";
const common = ["shared","shared"] as const;
const scales = [{x:24,y:120},{x:24,y:120}];
function source(at:number|string) {
  const view = loadIntervalView();
  view.binds.source.at = at;
  return view;
}
const left = deriveIntervals(source(1)), right = deriveIntervals(source(2));
const pair = [left,right];

it("derives all shared/free products and the scale-free row peer", () => {
  const comparison = search(pair,target,"compare");
  expect(comparison.status).toBe("enumerated");
  expect(comparison.decisions.map(d=>[d.atom,d.policy,d.accepted])).toEqual([
    [metric,common,true],[metric,["shared","free"],false],[metric,["free","shared"],false],
    [metric,["free","free"],false],[table,[],true],
  ]);
  const inspect = search(pair,target,"inspect");
  expect(inspect.decisions.filter(d=>d.accepted)).toHaveLength(5);
  expect(inspect.decisions[1].claims).toContain("shared-domain");
  expect(inspect.decisions[1].claims).not.toContain("shared-magnitude");
  expect(inspect.decisions[1].claims).not.toContain("metric-frequency-comparison");
  expect(search(pair,target,"total-change").decisions.filter(d=>d.accepted)).toEqual([]);
  expect(search(pair,target,"trend")).toMatchObject({status:"unsupported",decisions:[]});
  expect(search(pair,{...target,channels:["area"]},"compare")).toMatchObject({status:"enumerated",decisions:[]});
});

it("rechecks the requested task, admission and both axes during lowering",()=>{
  for(const [i,axis] of (["x","y"] as const).entries()){
    const changed = structuredClone(scales);
    changed[1][axis] *= 2;
    const free = i===0 ? ["free","shared"] as const : ["shared","free"] as const;
    expect(lower(pair,target,"compare",metric,common,changed).kind).toBe("unavailable");
    expect(lower(pair,target,"compare",metric,free,changed).kind).toBe("unavailable");
    expect(lower(pair,target,"inspect",metric,free,changed).kind).toBe("facet");
  }
  expect(lower(structuredClone(pair),target,"compare",metric,common,scales).kind).toBe("unavailable");
  expect(lower(pair,target,"compare",metric,common,[]).kind).toBe("unavailable");
  expect(lower(pair,target,"total-change",table,[],[])).toEqual({kind:"unavailable",reason:"exact-total-change"});
  expect(lower(pair,{...target,channels:["text"]},"compare",metric,common,scales).kind).toBe("unavailable");
});

it("distinguishes actual within-bin ambiguity from a missing total-change operator",()=>{
  expect(lower(pair,target,"compare",table,[],[])).toMatchObject({loss:["exact-total-change"]});
  for (const closure of ["left-closed","right-closed"] as const) {
    const panels=[1,2].map(at=>{
      const v=source(at);
      // The two wide outer empty intervals must not count as ambiguity.
      v.intervals={closure,cuts:[-8,...Array.from({length:10},(_,i)=>i-(closure==="right-closed"?1:0)),20]};
      return deriveIntervals(v);
    });
    expect(lower(panels,target,"compare",table,[],[])).toMatchObject({kind:"facet",loss:[]});
    expect(search(panels,target,"total-change")).toMatchObject({status:"enumerated",unmet:"exact-total-change"});
  }
});

it("does not certify the same population from equal bins and totals",()=>{
  const v=source(2);
  v.rows.products.push({id:"r",unit:"items"});
  for(const row of v.rows.lots)if(row.sku==="q")row.sku="r";
  for(const row of v.rows.stock)if(row.product==="q")row.product="r";
  const other=deriveIntervals(v);
  if(right.kind!=="qualified"||other.kind!=="qualified")throw Error("Expected two qualified snapshots");
  expect(other.groups).toEqual(right.groups);
  expect(other.bins).toEqual(right.bins);
  expect(other.contributions).not.toEqual(right.contributions);
  expect(search([left,other],target,"compare")).toMatchObject({status:"refused",reason:"Different contributions",decisions:[]});
});

it("preserves typed snapshot keys and supplied order for three panels",()=>{
  const v=source("1");
  for(const row of v.rows.stock)if(row.day===2)row.day="1";
  const third=deriveIntervals(v);
  const output=lower([right,third,left],target,"compare",table,[],[]);
  if(output.kind!=="facet")throw Error(output.reason);
  expect(output.partition).toBe("day");
  expect(output.panels.map(p=>p.at)).toEqual([2,"1",1]);
  expect(search([right,third,left,right],target,"compare").status).toBe("refused");
});

it("preserves evidence gaps while refusing known contradiction",()=>{
  const v=source(2);
  delete v.rows.lots;
  const missing=deriveIntervals(v);
  expect(search([left,missing],target,"compare")).toMatchObject({status:"unproven",operands:["qualified","unproven"]});
  const changed=source(2);
  changed.intervals.cuts=[0,3,6,9];
  expect(search([left,deriveIntervals(changed)],target,"compare").status).toBe("refused");
  expect(search([left,missing,left],target,"compare").status).toBe("refused");
});
