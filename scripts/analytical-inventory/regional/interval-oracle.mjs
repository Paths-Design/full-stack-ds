// Observation only. No production modules, IDs or shape helpers are imported.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

export function intervalOracle(directory) {
  function frozen(name, digest) {
    const bytes = readFileSync(name==="interval-peers.json"?new URL(name,import.meta.url):join(directory, name));
    if (createHash("sha256").update(bytes).digest("hex") !== digest) throw Error("Unexpected predictions: " + name);
    return JSON.parse(bytes);
  }
  const spec = frozen("interval-programs.json", "ca22e372a3aa724ef20ee780b51a5c6b1ff935636089d1b75aa3bf371d5fbf64");
  const domain = frozen("distribution.json", "df346390aeaf6c22a40c5ed28e02f494c6b97c44f011da2d291b88b18cf4d949");
  const peers = frozen("interval-peers.json", "1e31682be5c419a86ffdf4ce77611543ef2ccaa29458f65011fa113717f3b9ca");
  const ids = spec.identityOrder.reduce((rows, key) =>
    rows.flatMap(prefix => spec.universe[key].map(value => [...prefix, value])), [[]]).map(row => row.join("|"));
  const id = p => spec.identityOrder.map(k => p[k]).join("|");
  const same = (a, b) => isDeepStrictEqual([...a].sort(), [...b].sort());
  function membership(name, observation) {
    const expected = spec.cases[name].expected;
    if (observation.status !== "enumerated" || observation.support?.supported !== true ||
        !Array.isArray(observation.decisions) || !same(observation.decisions.map(id), ids)) return false;
    const retained = observation.decisions.filter(d => d.accepted);
    if (!same(retained.map(id), expected)) return false;
    return retained.every(p => {
      const extra = p.quantity === "count+density" ? "readback" : p.quantity + "Metric";
      return same(p.claims, [...spec.claims.common,...spec.claims[extra]]);
    });
  }
  function geometry(name, observed) {
    const expected = spec.geometry[name];
    if (!Array.isArray(observed) || !observed.length || observed.length !== expected.length) return false;
    const area = observed.reduce((sum,r) => sum + r.width*r.height, 0);
    const expectedArea = name === "equalWidthsCount" ? 3*spec.geometry.densityArea : spec.geometry.densityArea;
    return Math.abs(area-expectedArea) < 0.01 && observed.every((r,i) => {
      const [left,width,height] = expected[i];
      return r.visible && Math.abs(r.left-left)<0.01 && Math.abs(r.width-width)<0.01 &&
        Math.abs(r.height-height)<0.01 && Math.abs(r.bottom)<0.01;
    });
  }
  function readback(name, rows) {
    const equal = name === "equalWidths";
    const members = equal ? spec.cases.equalWidths.members : (peers[name] ?? domain.expected[name]).members;
    const { cuts, closure } = equal ? { ...spec.cases.equalWidths, closure:"left-closed" } : domain.inputs[peers[name]?"original":name];
    if (!Array.isArray(rows) || rows.length !== members.length) return false;
    return members.every((keys,i) => {
      const interval = closure === "left-closed" ? "["+cuts[i]+", "+cuts[i+1]+")" : "("+cuts[i]+", "+cuts[i+1]+"]";
      return isDeepStrictEqual(rows[i], [
        interval+" items", String(keys.length), String(keys.length/(cuts[i+1]-cuts[i]))+" locations / items", JSON.stringify(keys)
      ]);
    });
  }
  function association(name, count, obs) {
    const equal=name==="equalWidths";
    const {cuts,closure}=equal?{...spec.cases.equalWidths,closure:"left-closed"}:domain.inputs[name];
    const groups=equal?spec.cases.equalWidths.members:domain.expected[name].members;
    const unit=count?"locations":"locations / items";
    const labels=groups.map((keys,i)=>{
      const range=closure==="left-closed"?"["+cuts[i]+", "+cuts[i+1]+")":"("+cuts[i]+", "+cuts[i+1]+"]";
      return range+" items · "+(count?keys.length:keys.length/(cuts[i+1]-cuts[i]))+" "+unit;
    });
    return isDeepStrictEqual(obs.geometry.map(b=>b.label),labels) && isDeepStrictEqual(obs.labels,labels) &&
      obs.ticks.length===cuts.length && obs.ticks.every(([v,p],i)=>v===String(cuts[i])&&Math.abs(p-(cuts[i]-cuts[0])*24)<0.02) &&
      obs.levels.length===3 && obs.levels.every(([v,p],i)=>v===String(i/2)&&Math.abs(p-i*60)<0.02) &&
      obs.text.includes(unit+" · 120 px per unit") && obs.text.includes("items · 24 px per unit");
  }
  function paint(name, observed) {
    const expected=spec.geometry[name].flatMap(([,width,height])=>Array(width).fill(height));
    return observed.width===expected.length && isDeepStrictEqual(expected,observed.columns) &&
      expected.reduce((sum,h)=>sum+h,0)===observed.painted;
  }
  function table(name, obs) {
    const headers=["Interval","Count (locations)","Density","Members"];
    return obs.tables===1 && obs.tableVisible && obs.caption==="Interval observations" &&
      isDeepStrictEqual(obs.headers,headers) && readback(name,obs.rows) &&
      obs.tree.includes('table "Interval observations"') &&
      headers.every(label=>obs.tree.includes('columnheader "'+label+'"'));
  }
  return {spec,domain,peers,membership,geometry,readback,association,paint,table};
}
