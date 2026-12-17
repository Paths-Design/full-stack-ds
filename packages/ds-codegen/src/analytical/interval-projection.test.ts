import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { projectionSupport, type TargetInventory } from "./projection.js";
import { deriveIntervals, loadIntervalView } from "./interval-view.js";
import { enumerateIntervals, intervalIdentity, realizeInterval } from "./interval-projection.js";

it("limits distribution to the interval result and reports its common claims", () => {
  expect(projectionSupport("interval", "distribution")).toEqual({
    supported: true, resultKind: "interval", task: "distribution",
    requires: ["interval-extent", "declared-closure", "frequency-recoverable"],
  });
  for (const kind of ["graph", "relation"] as const) {
    expect(projectionSupport(kind, "distribution")).toMatchObject({
      supported:false, obligation:"invariant:distribution-on-" + kind,
    });
  }
  expect(projectionSupport("interval", "topology").supported).toBe(false);
});

const full: TargetInventory = { id:"test", channels:["position","length","text"], spaces:["cartesian","tabular"] };
const scales = { x:24, y:120 };
const density = "cartesian|position|length|density|zero";

it("exhausts the frozen product exactly once for each capability profile", () => {
  const file = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../scripts/analytical-inventory/regional/interval-programs.json");
  const spec: {
    identityOrder: string[];
    universe: Record<string,string[]>;
    cases: Record<string,Omit<TargetInventory,"id"> & { cuts?: number[]; expected: string[] }>;
    claims: Record<string,string[]>;
  } = JSON.parse(readFileSync(file, "utf8"));
  const ids = spec.identityOrder.reduce<string[][]>((prefixes,key) =>
    prefixes.flatMap(parts=>spec.universe[key].map(v=>[...parts,v])),[[]]).map(parts=>parts.join("|")).sort();
  for (const [id, profile] of Object.entries(spec.cases)) {
    const view = loadIntervalView();
    if (profile.cuts) view.intervals.cuts = profile.cuts;
    const result = deriveIntervals(view);
    const search = enumerateIntervals(result,{id, channels:profile.channels, spaces:profile.spaces});
    expect(search.status,id).toBe("enumerated");
    expect(search.decisions.map(intervalIdentity).sort(),id).toEqual(ids);
    const accepted = search.decisions.filter(d=>d.accepted);
    expect(accepted.map(intervalIdentity).sort(),id).toEqual([...profile.expected].sort());
    for (const d of accepted) {
      const extra = d.quantity==="count+density" ? "readback" : d.quantity+"Metric";
      expect([...d.claims].sort()).toEqual([...spec.claims.common,...spec.claims[extra]].sort());
    }
  }
});

it("keeps missing evidence and unsupported tasks outside the enumerated set", () => {
  const view = loadIntervalView();
  expect(enumerateIntervals(deriveIntervals({...view,intervals:{closure:"left-closed"}}),full))
    .toMatchObject({status:"unproven",decisions:[]});
  const result = deriveIntervals(view);
  expect(enumerateIntervals(result,full,"flow")).toMatchObject({status:"unsupported",decisions:[]});
  expect(realizeInterval(result,full,density,scales,["readback"])).toEqual({kind:"unavailable",reason:"metric unavailable"});
  expect(realizeInterval(result,full,density.replace("density","count"),scales,["metric"])).toMatchObject({kind:"unavailable"});
});

it("rejects copy and mutation even with an otherwise lawful selection", () => {
  const result = deriveIntervals(loadIntervalView());
  if (result.kind!=="qualified") throw Error(result.reason);
  const forged = structuredClone(result);
  for (const bin of forged.bins) bin.density=bin.count;
  expect(enumerateIntervals(forged,full)).toMatchObject({status:"refused",decisions:[]});
  expect(realizeInterval(forged,full,density,scales,["metric"])).toMatchObject({kind:"unavailable"});
  expect(Reflect.set(result.bins[0],"density",1)).toBe(false);
  expect(Reflect.set(result.bins[0].members,0,"other")).toBe(false);
  const output = realizeInterval(result,full,density,scales,["metric"]);
  if (output.kind!=="metric") throw Error(output.kind);
  expect(output.bars.map(b=>[b.left,b.width,b.height])).toEqual([[0,48,60],[48,96,30],[144,72,80]]);
});
