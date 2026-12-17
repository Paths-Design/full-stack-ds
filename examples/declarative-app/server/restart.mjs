// Live opt-in scenario. Creates one example plan and packing item in the local profile.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { renameSync } from "node:fs";
import { profile, persistentSpace, database } from "./store.mjs";

const ref = process.env.TRAILBOOK_PROJECT;
const identity = profile(ref);
const capture = process.env.TRAILBOOK_CAPTURE;
const port = Number(process.argv[2] || 24930);
const url = i => "http://127.0.0.1:" + (port+i);
const browser = await chromium.launch();
let server, stopped, native;
const pages = [];
async function start() {
  server = spawn(process.execPath, ["server/demo.mjs",String(port)], {stdio:["ignore","pipe","inherit"]});
  stopped = once(server,"exit");
  let ready = "";
  server.stdout.on("data", chunk => ready += chunk);
  await expect.poll(() => ready.includes(url(1)+"/session"),{timeout:30000}).toBe(true);
  console.log("Demo ready PID",server.pid);
}
async function stop() {
  server.kill();
  const [, signal] = await stopped;
  expect(signal).toBe("SIGTERM");
  console.log("Stopped PID",server.pid);
}
const field = page => page.locator('input[name="item"]');
const click = (page,label) => page.getByText(label,{exact:true}).click();
async function save(page,label) {
  const pending = page.waitForResponse(r => r.request().method() === "POST");
  await click(page,label);
  const response = await pending;
  console.log(label,response.status());
  expect(response.status()).toBe(200);
  await expect(page.getByRole("status")).toHaveText("Saved",{timeout:10000});
}
try {
  await start();
  for (const i of [0,1]) {
    const page = await browser.newPage({viewport:{width:640,height:860}});
    page.setDefaultTimeout(30000);
    await page.goto(url(i)+"/session");
    await page.getByLabel("Local access code").fill(identity.code);
    await page.getByRole("button",{name:"Sign in"}).click();
    await expect(page).toHaveURL(url(i)+"/trips");
    pages.push(page);
  }
  const [vue,svelte] = pages;
  await vue.goto(url(0)+"/hikes/fern");
  await click(vue,"Schedule a trip");
  await vue.locator('input[name="date"]').fill("2027-07-15");
  await vue.locator('input[name="meeting"]').fill("North gate");
  await save(vue,"Save trip");
  const trip = new URL(vue.url()).pathname;
  await click(vue,"Packing list");
  await expect(vue).toHaveURL(url(0)+trip+"/items");
  await svelte.goto(url(1)+trip+"/items");
  await click(vue,"Add item");
  await field(vue).fill("Water bottle");
  await save(vue,"Save item");
  await expect(svelte.getByText("Water bottle")).toBeVisible();
  await expect(svelte.getByText("TO PACK")).toBeVisible();
  if (capture) await svelte.screenshot({path:capture+"/packing.png",fullPage:true});
  await click(svelte,"Edit item");
  await expect(field(svelte)).toHaveValue("Water bottle");
  const item = new URL(vue.url()).pathname;
  expect(new URL(svelte.url()).pathname).toBe(item);
  console.log("Nested item",item);
  for (const page of pages) await page.evaluate(() => window.stillOpen = true);

  const competitor = await persistentSpace(database(ref),identity,"Second writer");
  const earlier = competitor.rows.get(item.split("/").at(-1));
  expect(earlier.revision).toBe(1);
  native = spawn("dist/Trailbook.app/Contents/MacOS/Trailbook",["--server-smoke",vue.url()],{
    timeout:60000, env:{...process.env,TRAILBOOK_SESSION:identity.code,TRAILBOOK_PROBE_FIELD:"item"}
  });
  const done = once(native,"exit");
  let output = "";
  native.stdout.on("data", chunk => output += chunk);
  native.stderr.on("data", chunk => console.error(String(chunk).slice(0,200)));
  await expect.poll(()=>output,{timeout:12000}).toContain("watching");
  await stop();
  await expect(vue.getByRole("status")).toContainText("Retrying");
  await start();
  for (const [i,page] of pages.entries()) {
    const read = await page.request.get(url(i)+item);
    expect(read.status()).toBe(200);
    expect(await read.text()).toContain("Water bottle");
  }
  console.log("Both fresh HTTP reads after restart contained Water bottle");
  await field(svelte).fill("Water filter");
  await svelte.locator('input[name="ready"]').press("Space");
  await save(svelte,"Save item");
  expect((await done)[0]).toBe(0);
  expect(output).toContain("observed Water filter");
  if (capture) renameSync(capture+"/native-server.png",capture+"/native-item.png");
  for (const [i,page] of pages.entries()) {
    await expect(field(page)).toHaveValue("Water filter via native",{timeout:10000});
    await expect(page.locator('input[name="ready"]')).toBeChecked();
    expect(await page.evaluate(()=>window.stillOpen)).toBe(true);
    if (capture) await page.screenshot({path:capture+"/"+["vue-item","svelte-item"][i]+".png", fullPage:true});
  }
  await stop();
  await expect(competitor.commit({...earlier,revision:2,values:{...earlier.values,item:"Stale"}},true))
    .rejects.toMatchObject({status:409});
  expect(competitor.rows.get(earlier.id).revision).toBe(3);
  console.log("Independent stale writer rejected 409 and refreshed revision 3");
  const fresh = await persistentSpace(database(ref), identity, "Reader");
  const row = fresh.rows.get(item.split("/").at(-1));
  expect(row.values).toEqual({item:"Water filter via native",ready:true});
  expect(row.parent).toBe(trip.split("/").at(-1));
  expect(row.revision).toBe(3);
  console.log("Independent Supabase read after shutdown",row.values,"revision",row.revision);
} finally {
  if (server?.exitCode === null && !server.signalCode) server.kill();
  if (native?.exitCode === null && !native.signalCode) native.kill();
  await browser.close();
}
