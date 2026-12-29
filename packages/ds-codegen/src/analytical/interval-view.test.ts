import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv } from "ajv";
import { FIXTURES_DIR } from "./necessity.js";
import { describe, expect, it } from "vitest";
import { deriveIntervals as run, loadIntervalView as fixture, renderIntervalSchema } from "./interval-view.js";

const file = (name: string) => readFileSync(join(FIXTURES_DIR, name), "utf8");

describe("interval grain and complete bound populations", () => {
  it("loads authored JSON through the emitted authority", () => {
    expect(renderIntervalSchema()).toBe(file("interval-view.schema.json"));
    const validate = new Ajv({strict:false}).compile(JSON.parse(file("interval-view.schema.json")));
    expect(validate(fixture())).toBe(true);
    expect(validate({ ...fixture(), counts: [1, 1, 2] })).toBe(false);
    expect(fixture()).toEqual(JSON.parse(file("interval-view.json")));
    expect(run({ ...fixture(), counts: [1, 1, 2] }).kind).toBe("refused");
  });
  it("changes only the snapshot predicate and conserves every typed identity", () => {
    const f = fixture();
    const result = run(f);
    if (result.kind !== "qualified") throw Error(result.reason);
    expect(result.total).toBe(16);
    expect(result.grain).toEqual(["lower", "upper"]);
    expect(result.bins.map(b => [b.lower,b.upper,b.members,b.count,b.density])).toEqual([
      [0,2,["B"],1,1/2], [2,6,["I"],1,1/4], [6,9,[1,"number 1"],2,2/3],
    ]);
    expect(result.groups).toContainEqual({ key:1, parent:"West", value:8 });
    expect(result.contributions).toHaveLength(5);
    expect(result.contributions).toContainEqual([1,"q"]);
    expect(Reflect.set(result.contributions[0],1,"other")).toBe(false);
    for (const rows of Object.values(f.rows)) rows.reverse();
    expect(run(f)).toEqual(result);
    f.binds.source.at = 1;
    expect(run(f)).toMatchObject({ kind:"qualified", total:14, groups:expect.arrayContaining([{key:1,parent:"West",value:6}]) });
  });
  it("removes only the selected snapshot from the restrictions on a distribution total", () => {
    for (const axes of [["warehouse"], ["day", "warehouse"]]) {
      const f = fixture();
      f.structure.relations.stock.fields.quantity.additivity = { kind: "semi-additive", nonAdditiveAlong: axes };
      expect(run(f)).toMatchObject({ kind: "refused", reason: expect.stringContaining("REL_ADDITIVITY_SUM_SEMIADDITIVE") });
    }
  });
  it("carries measurement bounds through snapshot selection and total qualification", () => {
    const f = fixture();
    const fields = f.structure.relations.stock.fields;
    fields.quantity.bounds = { lower: "lo", upper: "hi" };
    fields.lo = { transformation: "ratio" };
    fields.hi = { transformation: "ratio" };
    for (const row of f.rows.stock) {
      row.lo = 0;
      row.hi = 100;
    }
    expect(run(f)).toEqual(run(fixture()));
    const observed = f.rows.stock.find(row => row.day === 2 && Number(row.quantity) > 0)!;
    delete observed.hi;
    expect(run(f)).toMatchObject({ kind: "unproven", reason: expect.stringContaining("Incomplete observation") });
    observed.hi = 0;
    expect(run(f)).toMatchObject({ kind: "refused", reason: "Contradicted bounds" });
  });
  it("separates missing evidence, explicit empty populations, and a dropped lot", () => {
    const f = fixture();
    f.rows.stock.splice(6,1);
    expect(run(f).kind).toBe("unproven");
    f.rows.stock = [];
    expect(run(f).kind).toBe("unproven");
    f.rows.locations = [];
    f.rows.lots = [];
    expect(run(f).kind).toBe("empty");
    delete f.rows.stock;
    expect(run(f).kind).toBe("unproven");
  });
  it("rejects conflicts, duplicate keys and invalid references", () => {
    const changes: ((f: ReturnType<typeof fixture>) => void)[] = [
      f => { f.rows.products[1].unit = "kg"; },
      f => { f.rows.stock.push(f.rows.stock[5]); },
      f => { f.binds.entities.key = "region"; },
      f => { f.rows.stock[6].warehouse = "1"; },
      f => { f.binds.source.measure = "constructor"; },
      f => { f.binds.roster.part = "site"; },
      f => { f.rows.stock[5].quantity = -1; },
      f => { f.structure.relations.stock.fields.quantity.additivity = {kind:"semi-additive",nonAdditiveAlong:["product"]}; },
      f => { f.structure.relations.stock.fields.quantity.additivity = {kind:"semi-additive",nonAdditiveAlong:["prodcut"]}; },
      f => { f.rows.stock.splice(5,1); f.rows.products[1].unit = "kg"; },
    ];
    for (const change of changes) {
      const f = fixture();
      change(f);
      expect(run(f).kind).toBe("refused");
    }
  });
  it("uses the bound populations, even when other populated relations still resolve", () => {
    const f = fixture();
    f.structure.relations.other = f.structure.relations.locations;
    f.rows.other = f.rows.locations.map(row => ({...row,region:"Alternate"}));
    expect(run(f)).toMatchObject({groups:expect.arrayContaining([{key:"B",parent:"East",value:0}])});
    f.binds.entities.relation = "other";
    expect(run(f)).toMatchObject({groups:expect.arrayContaining([{key:"B",parent:"Alternate",value:0}])});
    f.rows.other.pop();
    expect(run(f).kind).toBe("refused");
    delete f.rows.other;
    expect(run(f).kind).toBe("unproven");
  });
  it("will not assume an additive measure or impute a null observation", () => {
    const f = fixture();
    f.rows.stock[5].quantity = null;
    expect(run(f).kind).toBe("unproven");
    f.rows.stock[5].quantity = 5;
    delete f.structure.relations.stock.fields.quantity.additivity;
    expect(run(f).kind).toBe("unproven");
  });
  it("resolves an absent population only among supplied relation names", () => {
    for (const role of ["source", "entities", "parts", "roster"] as const) {
      const f = fixture();
      const name: string = "constructor";
      const original = f.binds[role].relation;
      f.structure.relations[name] = f.structure.relations[original];
      delete f.structure.relations[original];
      const population = f.rows[original];
      delete f.rows[original];
      f.binds[role].relation = name;
      expect(run(f).kind, role).toBe("unproven");
      f.rows[name] = population;
      expect(run(f).kind, role).toBe("qualified");
    }
  });
  it("keeps incomplete reference keys distinct from known exclusions", () => {
    const f = fixture();
    delete f.rows.locations[0].id;
    expect(run(f).kind).toBe("unproven");
    const g = fixture();
    delete g.rows.lots[0].site;
    expect(run(g).kind).toBe("unproven");
    g.rows.lots[0].sku = "q";
    expect(run(g).kind).toBe("refused");
  });
  it("detects an observed unit conflict even with an absent roster", () => {
    const f = fixture();
    delete f.rows.lots;
    f.rows.products[1].unit = "kg";
    expect(run(f)).toMatchObject({kind:"refused",reason:"Incompatible part unit"});
  });
  it("retains empty intervals and rejects uncovered boundaries without clamping", () => {
    const f = fixture();
    f.intervals.cuts = [0,2,3,6,9];
    expect(run(f)).toMatchObject({kind:"qualified",bins:expect.arrayContaining([{lower:3,upper:6,count:0,density:0,members:[]}])});
    f.intervals.closure = "right-closed";
    expect(run(f).kind).toBe("refused");
    f.intervals.cuts = [-1,2,6,9];
    expect(run(f)).toMatchObject({kind:"qualified",bins:[
      {members:["B","I"],density:2/3}, {members:["number 1"],density:1/4}, {members:[1],density:1/3},
    ]});
    for (const cuts of [[0,2,2,9], [0,6,2,9], [0,Number.MIN_VALUE,9], [0,Infinity]]) {
      f.intervals = {closure:"left-closed",cuts};
      expect(run(f).kind).toBe("refused");
    }
    f.intervals = {cuts:[0,2,6,9]};
    expect(run(f)).toMatchObject({kind:"refused",reason:"REL_BIN_CLOSURE_UNDECLARED"});
    f.intervals = {closure:"left-closed"};
    expect(run(f).kind).toBe("unproven");
  });
});
