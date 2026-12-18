import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { distinctLookupCount, resolveLookup } from "./bound-lookup.js";
import { bindOperation, judgeOperation } from "./projection.js";

it("replays the frozen typed cases and regional consumer against the live sources",()=>{
  const cwd = resolve(__dirname,"../../../..");
  const run = (name:string) => JSON.parse(execFileSync(process.execPath,[
    "--import","./packages/ds-tokens/node_modules/tsx/dist/loader.mjs",
    "scripts/analytical-inventory/"+name+"/replay.mjs",
  ],{cwd,encoding:"utf8",maxBuffer:4*1024*1024}));
  const lookup = run("lookup");
  expect(lookup.failures).toEqual([]);
  expect(lookup.cases.wrongEqual.actual).toEqual(["refused"]);
  const regional = run("regional");
  expect(regional.failures).toEqual([]);
  expect(regional.raw.lookup.day2.matches.unit).toContainEqual([[1,"q"],"q"]);
  expect(regional.raw.across.kind).toBe("refused");
  expect(regional.raw.lookup.source.relations.stock.fields.quantity.additivity.nonAdditiveAlong).toEqual(["day"]);
  expect(regional.raw.daily.map((r:{total:number})=>r.total)).toEqual([14,16]);
});

it("restricts additivity only along axes still present after a fixed slice",()=>{
  const req=input();
  const fields=req.structure.relations.lines.fields;
  const evaluate=(axes:string[])=>{
    Object.assign(fields,{qty:{transformation:"ratio",additivity:{kind:"semi-additive",nonAdditiveAlong:axes}}});
    return resolveLookup({...req,slice:{field:"zone",value:"a"}});
  };
  expect(evaluate(["zone"])).toMatchObject({kind:"selected",structure:{relations:{lines:{
    grain:["item"],fields:{qty:{additivity:{kind:"additive"}}},
  }}}});
  expect(evaluate(["zone","item"])).toMatchObject({kind:"selected",structure:{relations:{lines:{
    fields:{qty:{additivity:{kind:"semi-additive",nonAdditiveAlong:["item"]}}},
  }}}});
  expect(evaluate(["foreign"]).kind).toBe("refused");
});

const key = {transformation:"nominal",key:true};
function input() {
  return {
    structure:{relations:{
      lines:{grain:["zone","item"],fields:{zone:key,item:key,site:key,backup:key}},
      sites:{grain:["id"],fields:{id:key,stock:{transformation:"ratio",unit:{units:["items"]},additivity:{kind:"additive"}}}},
    }},
    from:"lines",
    rows:{
      lines:[{zone:"a",item:1,site:1,backup:"1"},{zone:"a",item:"1",site:1,backup:1}],
      sites:[{id:1,stock:7},{id:"1",stock:5}],
    },
    bindings:[{with:"sites",field:"site",take:"stock",cardinality:"many-to-one",evidence:{kind:"compute"}}],
  };
}

it("does not let an ordinary left-grain sum double count a repeated site",()=>{
  const req = input();
  const result = resolveLookup(req);
  if (result.kind !== "selected") throw Error(result.reason);
  expect(result.matches.stock).toEqual([[["a",1],1],[["a","1"],1]]);
  expect(result.rows.map(r=>r.stock)).toEqual([7,7]);
  expect(distinctLookupCount(result,"stock")).toBe(7);
  const op = bindOperation(result.structure,{relation:"lines",field:"stock",op:"sum",along:["item"]});
  expect(judgeOperation(result.structure,op).kind).toBe("refused");
  expect(()=>distinctLookupCount(structuredClone(result),"stock")).toThrow(/issued/);
  expect(()=>{result.matches.stock[0][0][0]="b";}).toThrow();
  req.rows.sites[0].stock=500;
  expect(result.rows[0].stock).toBe(7);
  expect(Object.isFrozen(req.rows.lines[0])).toBe(false);
});

it("a changed binding selects a different typed endpoint independent of right order",()=>{
  const req = input();
  req.rows.sites.reverse();
  req.bindings[0].field="backup";
  req.bindings[0].cardinality="one-to-one";
  const result = resolveLookup(req);
  if (result.kind !== "selected") throw Error(result.reason);
  expect(result.matches.stock).toEqual([[["a",1],"1"],[["a","1"],1]]);
  expect(result.rows.map(r=>r.stock)).toEqual([5,7]);
  expect(distinctLookupCount(result,"stock")).toBe(12);
});

it("rejects supplied stale matches even with equal quantities and unknown coverage",()=>{
  const req=input();
  req.rows.sites[1].stock=7;
  const evidence={kind:"supplied",complete:false,links:[[["a",1],"1"]]};
  expect(resolveLookup({...req,bindings:[{...req.bindings[0],evidence}]})).toMatchObject({
    kind:"refused",reason:"Match contradicts binding",
  });
});

it("distinguishes missing sources, empty selection, and invalid references",()=>{
  const req = input();
  expect(resolveLookup({...req,rows:{sites:req.rows.sites}}).kind).toBe("unproven");
  expect(resolveLookup({...req,rows:{lines:req.rows.lines}}).kind).toBe("unproven");
  expect(resolveLookup({...req,rows:{...req.rows,lines:[]}}).kind).toBe("empty");
  expect(resolveLookup({...req,rows:{...req.rows,sites:[]}}).kind).toBe("refused");
  expect(resolveLookup({...req,slice:{field:"zone",value:"b"}}).kind).toBe("empty");
  expect(resolveLookup({...req,from:"constructor"}).kind).toBe("refused");
  expect(resolveLookup({...req,rows:{...req.rows,sites:[{id:1}]}}).kind).toBe("unproven");
});

it("rejects invalid grain, output collisions, unsafe counts and stale supplied claims",()=>{
  for(const change of [
    (r:ReturnType<typeof input>)=>r.rows.lines.push(r.rows.lines[0]),
    (r:ReturnType<typeof input>)=>r.rows.sites.push(r.rows.sites[0]),
    (r:ReturnType<typeof input>)=>r.bindings.push(r.bindings[0]),
    (r:ReturnType<typeof input>)=>r.bindings[0].cardinality="one-to-one",
    (r:ReturnType<typeof input>)=>r.rows.sites[0].stock=Number.MAX_SAFE_INTEGER+1,
    (r:ReturnType<typeof input>)=>r.bindings[0].take="site",
    (r:ReturnType<typeof input>)=>r.bindings[0].field="absent",
    (r:ReturnType<typeof input>)=>r.bindings[0].evidence={kind:"compute",links:[]} as {kind:string},
  ]){
    const req=input();
    change(req);
    const result=resolveLookup(req);
    expect(result.kind).toBe("refused");
    expect(result).not.toHaveProperty("rows");
  }
});

it("does not certify injectivity when the repeated target lacks its quantity",()=>{
  const req=input();
  req.bindings[0].cardinality="one-to-one";
  expect(resolveLookup({...req,rows:{...req.rows,sites:[{id:1}]}}).kind).toBe("refused");
});

it("does not drop qualifications on the right when computing a count",()=>{
  const req=input();
  const stock=req.structure.relations.sites.fields.stock;
  Object.assign(stock,{proportion:true,whole:"fixed"});
  expect(resolveLookup(req).kind).toBe("unsupported");
});

it("keeps a missing source path unresolved even when links are supplied",()=>{
  const req=input();
  const evidence={kind:"supplied",complete:true,links:[[["a",1],1]]};
  const rows={...req.rows,lines:[{zone:"a",site:1,backup:"1"}]};
  expect(resolveLookup({...req,rows,bindings:[{...req.bindings[0],evidence}]}).kind).toBe("unproven");
});
