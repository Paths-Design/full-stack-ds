import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, renameSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { configuredClient, sessions } from "./auth.mjs";

const users = JSON.parse(readFileSync(0,"utf8"));
const {client,directory} = configuredClient();
const spaces = [24830,24831].map(port=>sessions(client,directory,port));
const [a,b] = await Promise.all(users.map(user => client.signIn(user.email,user.password)));
assert.notEqual(a.user.id,b.user.id);
const snapshot = user => client.snapshot(user.access_token);
const write = async (user,row,base) => {
  const {stamp,contract} = base ?? await snapshot(user);
  return client.write(user.access_token,{p_id:row.id,p_family:row.family,p_parent:row.parent,
    p_revision:row.revision,p_fields:row.values,p_stamp:stamp,p_contract:contract});
};
const own = async user => {
  const result = await snapshot(user);
  assert(result.owner === user.user.id && result.rows.every(row => row.owner === result.owner));
  return result.rows;
};
await assert.rejects(client.snapshot("invalid"),{status:401});
assert.equal((await own(a)).length,0);
assert.equal((await own(b)).length,0);
console.log("Two distinct Supabase password sessions, empty initial RLS reads, invalid bearer 401");
const browser = await chromium.launch();
const services = [];
const handles = new Map();
const capture = process.env.TRAILBOOK_CAPTURE;
const url = i => "http://127.0.0.1:" + (24830+i);
const item = page => page.locator('input[name="item"]');
const click = (page,label) => page.getByText(label,{exact:true}).click();
let native;
async function launch(index) {
  const child = spawn(process.execPath,["server/auth.mjs",["vue","svelte"][index],String(24830+index)],{
    stdio:["ignore","pipe","inherit"]
  });
  services[index] = child;
  let ready = false;
  child.stdout.on("data",chunk => { if (String(chunk).includes(url(index)+"/session")) ready = true; });
  await expect.poll(()=>ready,{timeout:10000}).toBe(true);
  console.log("Listening",index,child.pid);
}
async function stop(index) {
  const child = services[index];
  if (!child || child.exitCode !== null || child.signalCode) return;
  const done = once(child,"exit");
  child.kill();
  await done;
}
async function save(page,label,code=200) {
  const response = page.waitForResponse(r => r.request().method()==="POST");
  await click(page,label);
  expect((await response).status()).toBe(code);
  if (code===200) await expect(page.getByRole("status")).toHaveText("Saved",{timeout:12000});
}
async function login(index,user) {
  const page = await browser.newPage({viewport:{width:640,height:860}});
  page.setDefaultTimeout(15000);
  await page.goto(url(index)+"/session");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await click(page,"Sign in");
  await expect(page).toHaveURL(url(index)+"/trips",{timeout:12000});
  const cookie = (await page.context().cookies()).find(c=>c.name==="trail_"+(24830+index));
  assert(cookie?.httpOnly && cookie.sameSite==="Strict" && /^[a-f0-9]{48}$/.test(cookie.value));
  handles.set(cookie.value,index);
  return page;
}
try {
  await Promise.all([launch(0),launch(1)]);
  assert.notEqual(services[0].pid,services[1].pid);
  const [vue,svelte,otherVue,otherSvelte] = await Promise.all([
    login(0,users[0]),login(1,users[0]),login(0,users[1]),login(1,users[1])
  ]);
  await vue.goto(url(0)+"/hikes/fern");
  await click(vue,"Schedule a trip");
  await vue.locator('input[name="date"]').fill("2027-07-15");
  await vue.locator('input[name="meeting"]').fill("North gate");
  await save(vue,"Save trip");
  const trip = new URL(vue.url()).pathname;
  await expect(svelte.getByText("North gate")).toBeVisible({timeout:10000});
  await click(vue,"Packing list");
  await svelte.goto(url(1)+trip+"/items");
  await click(vue,"Add item");
  await item(vue).fill("Water bottle");
  await save(vue,"Save item");
  await expect(svelte.getByText("Water bottle")).toBeVisible({timeout:10000});
  await click(svelte,"Edit item");
  const path = new URL(vue.url()).pathname;
  await expect(svelte).toHaveURL(url(1)+path);
  const rows = await own(a);
  assert.equal(rows.length,2);
  const child = rows.find(row=>row.family==="items");
  const parent = rows.find(row=>row.family==="trips");
  assert.equal(child.parent,parent.id);
  assert.equal((await own(b)).length,0);
  const recordB = {...parent,id:randomUUID(),values:{...parent.values,meeting:"South gate"}};
  await write(b,recordB);
  const childB = {...child,id:randomUUID(),parent:recordB.id,values:{item:"Sun hat",ready:true}};
  await write(b,childB);
  for (const [user,foreign,foreignChild] of [[a,recordB,childB],[b,parent,child]]) {
    const visible = await own(user);
    assert.equal(visible.length,2);
    assert(!visible.some(row=>row.id===foreign.id || row.id===foreignChild.id));
    for (const row of [foreign,foreignChild]) await assert.rejects(write(user,{...row,revision:2}),{status:409});
    await assert.rejects(write(user,{...foreignChild,id:randomUUID()}),{status:409});
  }
  await assert.rejects(write(a,{...child,revision:2,values:{...child.values,owner:b.user.id}}),{status:422});
  assert.deepEqual(await own(a),rows);
  assert.equal((await own(b)).find(row=>row.id===recordB.id).revision,1);
  console.log("Direct RLS reads 2 rows each. Both directions denied foreign updates and cross-owner parents. Extra field rejected");
  for (const [i,first,second] of [[0,vue,otherVue],[1,svelte,otherSvelte]]) {
    const otherTrip = trip.replace(parent.id,recordB.id);
    for (const [page,hidden,hiddenItem,marker] of [[second,trip,path,"North gate"],
      [first,otherTrip,otherTrip+"/items/"+childB.id,"South gate"]]) {
      const list = await page.request.get(url(i)+"/trips");
      assert.equal(list.status(),200);
      assert(!(await list.text()).includes(marker));
      for (const route of [hidden,hidden+"/items",hidden+"/items/new",hiddenItem]) {
        assert.equal((await page.request.get(url(i)+route)).status(),404);
      }
      for (const route of [hidden,hiddenItem]) {
        const response = await page.request.post(url(i)+route,{headers:{origin:url(i)},data:{version:"other",values:{}}});
        assert.equal(response.status(),404);
      }
    }
  }
  console.log("Both servers returned 404 for foreign records, lists, create paths and writes, both directions");
  for (const page of [vue,svelte]) await page.evaluate(()=>window.openMarker=true);
  const handle = await spaces[0].login(users[0].email,users[0].password);
  handles.set(handle,0);
  assert.equal(await spaces[1].identify(handle),undefined);
  console.log("Port-specific session stores isolated");
  native = spawn("dist/Trailbook.app/Contents/MacOS/Trailbook",["--server-smoke",vue.url()],{
    timeout:45000,env:{...process.env,TRAILBOOK_SESSION:handle,TRAILBOOK_PROBE_FIELD:"item"}
  });
  const done = once(native,"exit");
  let output = "";
  native.stdout.on("data",chunk=>output+=chunk);
  await expect.poll(()=>output.includes("watching"),{timeout:15000}).toBe(true);
  await stop(0);
  await expect(vue.getByRole("status")).toContainText("Retrying");
  await item(svelte).fill("Water filter");
  await svelte.locator('input[name="ready"]').press("Space");
  await save(svelte,"Save item");
  await launch(0);
  assert.equal((await done)[0],0);
  assert(output.includes("observed Water filter"));
  if (capture) renameSync(capture+"/native-server.png",capture+"/native-item.png");
  for (const [i,page] of [vue,svelte].entries()) {
    await expect(item(page)).toHaveValue("Water filter via native",{timeout:10000});
    await expect(page.locator('input[name="ready"]')).toBeChecked();
    assert(await page.evaluate(()=>window.openMarker));
    if (capture) await page.screenshot({path:capture+"/"+["vue","svelte"][i]+".png",fullPage:true});
  }
  console.log("Svelte saved while Vue was stopped. SwiftUI reconnected to replacement Vue and saved back to both live windows");
  await item(vue).fill("Unsaved draft");
  let delayed = false;
  let refreshes = 0;
  let overlappingPoll = false;
  await svelte.route(url(1)+path,async route => {
    const request = route.request();
    if (request.method()==="GET" && !request.headers()["if-none-match"]) {
      refreshes++;
      delayed = true;
      await new Promise(resolve=>setTimeout(resolve,1800));
      delayed = false;
    } else if (delayed) overlappingPoll = true;
    await route.continue();
  });
  await item(svelte).fill("New value");
  await save(svelte,"Save item");
  assert.equal(refreshes,1);
  assert.equal(overlappingPoll,false);
  console.log("Delayed post-save refresh retained Saved without overlapping polls");
  await expect(vue.getByRole("status")).toContainText("Updated elsewhere",{timeout:10000});
  await save(vue,"Save item",409);
  await expect(item(vue)).toHaveValue("Unsaved draft");
  const base = await snapshot(a);
  const latest = base.rows.find(row=>row.id===child.id);
  assert.equal(latest.values.item,"New value");
  const next = {...latest,revision:latest.revision+1};
  const race = await Promise.allSettled(["First","Second"].map(value =>
    write(a,{...next,values:{...next.values,item:value}},base)));
  assert.equal(race.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(race.find(r=>r.status==="rejected").reason.status,409);
  assert.equal((await own(b)).find(row=>row.id===childB.id).values.item,"Sun hat");
  await otherSvelte.goto(url(1)+"/session");
  await click(otherSvelte,"Sign out");
  await expect(otherSvelte.getByLabel("Email")).toBeVisible();
  assert.equal((await otherSvelte.request.get(url(1)+"/trips")).status(),401);
  console.log("Dirty draft preserved, stale save 409, concurrent writes one commit and one 409, second account unchanged, logout 401");
} finally {
  if (native?.exitCode===null && !native.signalCode) native.kill();
  await browser.close();
  await Promise.all([stop(0),stop(1)]);
  for (const [handle,i] of handles) spaces[i].logout(handle);
}
