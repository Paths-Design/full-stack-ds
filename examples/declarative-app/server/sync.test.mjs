import { test } from "node:test";
import assert from "node:assert/strict";
import { workspace } from "./account.mjs";
import { serve } from "./http.mjs";
import { discover } from "../routes.mjs";
import { readFileSync } from "node:fs";

const values = { date:"2027-06-11", meeting:"North entrance", packed:false };
const path = "/hikes/fern/trips/new";
const headers = token => ({ authorization: "Bearer " + token, accept:"application/json", "x-trail-schema":"1" });
const post = (url, token, data, extra = {}) => fetch(url, { method:"POST", headers: { ...headers(token), "content-type":"application/json", ...extra }, body:JSON.stringify(data) });

test("ownership, parent, stale writes, allowed fields and denied origins", async t => {
  const space = workspace();
  const token = space.issue("A");
  const other = space.issue("B");
  const service = await serve({ space, authorize: (_, row) => row.id !== "copper" });
  t.after(service.close);
  const url = service.url + path;
  const get = (url, key = token) => fetch(url, { headers:headers(key) });
  assert.equal((await get(url, "bad")).status,401);
  assert.equal((await get(url.replace("fern","copper"))).status,404);
  const { version } = await (await get(url)).json();
  const payload = { version, values };
  assert.equal((await post(url,"bad",payload)).status,401);
  assert.equal((await post(url,token,payload,{origin:"http://untrusted.test"})).status,403);
  for (const invalid of [{owner:other},{id:"a"},{date:"2027-02-30"},{packed:"true"},{meeting:" "},{meeting:"x".repeat(101)}]) {
    assert.equal((await post(url,token,{version,values:{...values,...invalid}})).status,422);
  }
  assert.equal(space.rows.size,0);
  const results = await Promise.all([post(url,token,payload),post(url,token,payload)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const saved = service.url + (await results.find(r=>r.ok).json()).location;
  const record = await (await get(saved)).json();
  const write = { version:record.version, values:{...values,meeting:"Bridge"} };
  assert.equal((await get(saved,other)).status,404);
  assert.equal((await post(saved,other,write)).status,404);
  assert.equal((await post(saved.replace("fern","mirror"),token,write)).status,404);
  assert.equal((await post(saved,token,write)).status,200);
  assert.equal((await post(saved,token,write)).status,409);
  assert.equal(space.rows.size,1);
  assert(!(await (await get(service.url+"/trips",other)).text()).includes("Bridge"));
  await service.publish(discover());
  assert((await (await get(saved)).text()).includes("Bridge"));
  service.rollback();
  assert((await (await get(saved)).text()).includes("Bridge"));
});

test("rename both resource families, path segments and field names with JSON alone", async t => {
  const source = discover();
  const input = JSON.parse(JSON.stringify(source).replaceAll("hikes","venues").replaceAll("trips","visits").replaceAll("meeting","arrival"));
  const space = workspace();
  const token = space.issue("A");
  const service = await serve({ space, input });
  t.after(service.close);
  const url = service.url + "/venues/fern/visits/new";
  const view = await (await fetch(url,{headers:headers(token)})).json();
  const response = await post(url,token,{version:view.version,values:{arrival:"West",date:values.date,packed:false}});
  assert.equal(response.status,200);
  const result = await response.json();
  assert.match(result.location,/^\/venues\/fern\/visits\/[a-f0-9-]+$/);
  assert((await (await fetch(service.url+"/visits",{headers:headers(token)})).text()).includes("West"));
  for (const file of ["../routes.mjs","../validate.mjs","../collection.mjs","./http.mjs","./account.mjs","./resolve.mjs","./resources.mjs","./sync.js"]) {
    assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),"utf8"),/\b(?:hikes?|trips?)\b/i);
  }
});
