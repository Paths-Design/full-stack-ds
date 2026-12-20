import { RelationalStructure } from "../../../packages/ds-codegen/src/analytical/relation-model.js";

type Id = number | string;
type Stock = [Id, Id, Id, number, Id?];
type Catalog = [Id, string];
type Snapshot = {
  day: Id;
  locationField: "warehouse" | "alternate";
  stock: Stock[];
  products: Catalog[];
  locations: Catalog[];
  evidence?: {complete: boolean; links: [[Id, Id], Id][]};
};

const nominal = {transformation:"nominal"};
const key = {...nominal,key:true};
const products = {grain:["id"],fields:{id:key,unit:nominal}};
export const regionalSource = RelationalStructure.parse({relations:{
  stock:{grain:["day","warehouse","product"],fields:{
    day:nominal,warehouse:key,product:nominal,alternate:nominal,
    quantity:{transformation:"ratio",unit:{units:["items"]},additivity:{kind:"semi-additive",nonAdditiveAlong:["day"]}},
  }},
  locations:{grain:["id"],fields:{id:key,region:nominal}},products,
}});
export const unitBinding = {with:"products",field:"product",take:"unit",cardinality:"many-to-one",evidence:{kind:"compute"}};

const record = (v:unknown): v is Record<string,unknown> => !!v && typeof v==="object" && !Array.isArray(v);
const text = (v:unknown) => typeof v==="string" && v.length>0 && v.length<=128;
const id = (v:unknown) => text(v) || Number.isSafeInteger(v);
const list = (v:unknown, accepts:(entry:unknown)=>boolean) => Array.isArray(v) && v.length<=500 && v.every(accepts);
const catalog = (v:unknown) => Array.isArray(v) && v.length===2 && id(v[0]) && text(v[1]);
const fields = new Set(["day","locationField","stock","locations","products","evidence"]);

/** Validate the bounded file format before projecting tuples onto declared columns. */
export function isRegionalSnapshot(v:unknown): v is Snapshot {
  if (!record(v) || Object.keys(v).some(k=>!fields.has(k)) || !id(v.day) ||
      (v.locationField!=="warehouse" && v.locationField!=="alternate") ||
      !list(v.locations,catalog) || !list(v.products,catalog) ||
      !list(v.stock,r=>Array.isArray(r) && (r.length===4 || (r.length===5 && id(r[4]))) &&
        id(r[0]) && id(r[1]) && id(r[2]) && Number.isSafeInteger(r[3]) && r[3]>=0)) return false;
  const e = v.evidence;
  return e===undefined || (record(e) && Object.keys(e).every(k=>k==="complete" || k==="links") &&
    typeof e.complete==="boolean" && list(e.links,p=>Array.isArray(p) && p.length===2 &&
      Array.isArray(p[0]) && p[0].length===2 && p[0].every(id) && id(p[1])));
}

export function regionalRequest(input:Snapshot) {
  return {
    structure:regionalSource,
    from:"stock",slice:{field:"day",value:input.day},
    rows:{
      stock:input.stock.map(([day,warehouse,product,quantity,alternate])=>({
        day,warehouse,product,quantity,...(alternate===undefined?{}:{alternate}),
      })),
      locations:input.locations.map(([id,region])=>({id,region})),
      products:input.products.map(([id,unit])=>({id,unit})),
    },
    bindings:[{
      with:"locations",field:input.locationField,take:"region",cardinality:"many-to-one",
      evidence:input.evidence ? {kind:"supplied",...input.evidence} : {kind:"compute"},
    },unitBinding],
  };
}
