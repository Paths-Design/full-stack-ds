import { chromium, expect } from "@playwright/test";
import { createServer, request } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { renameSync } from "node:fs";
import { workspace } from "./account.mjs";
import { serve } from "./http.mjs";
import { discover } from "../routes.mjs";

const space = workspace();
const token = space.issue(discover().records.account.name);
const capture = process.env.TRAILBOOK_CAPTURE;
const browser = await chromium.launch();
const servers = [];
const errors = [];
const meeting = page => page.locator('input[name="meeting"]');
const save = async page => {
  await page.getByText("Save trip",{exact:true}).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
};
try {
  const pages = [];
  for (const target of ["vue","svelte"]) {
    const service = await serve({target,space});
    servers.push(service);
    const page = await browser.newPage({viewport:{width:640,height:880}});
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => errors.push(e.message));
    pages.push(page);
    await page.goto(service.url + "/session");
    await page.getByLabel("Local access code").fill(token);
    await page.getByRole("button",{name:"Sign in"}).click();
    await expect(page.getByText("My trips",{exact:true}).first()).toBeVisible();
    await expect(page.getByText(/No trips yet/)).toBeVisible();
  }
  const [one,two] = pages;
  await two.evaluate(() => window.marker = 1);
  await one.goto(servers[0].url + "/hikes/fern");
  await one.getByText("Schedule a trip",{exact:true}).click();
  await one.locator('input[name="date"]').fill("2027-06-08");
  await meeting(one).fill("West entrance");
  await save(one);
  expect(one.url()).toMatch(/\/hikes\/fern\/trips\/[a-f0-9-]{36}/);
  await expect(two.getByText("West entrance")).toBeVisible();
  expect(await two.evaluate(() => window.marker)).toBe(1);
  console.log("Vue created",one.url(),"Svelte list updated in place");
  if (capture) await two.screenshot({path:capture+"/list.png",fullPage:true});
  await two.getByText("Edit trip").click();
  await expect(meeting(two)).toHaveValue("West entrance");
  await meeting(two).fill("Lake gate");
  await two.locator('input[name="packed"]').press("Space");
  await save(two);
  await expect(meeting(one)).toHaveValue("Lake gate");
  await expect(one.locator('input[name="packed"]')).toBeChecked();
  console.log("Svelte text and switch reached Vue");
  await meeting(one).fill("Local draft");
  await meeting(two).fill("Peer change");
  await save(two);
  await expect(one.getByRole("status")).toContainText("Updated elsewhere");
  const stale = one.waitForResponse(r => r.request().method() === "POST");
  await one.getByText("Save trip",{exact:true}).click();
  expect((await stale).status()).toBe(409);
  await expect(meeting(one)).toHaveValue("Local draft");
  console.log("409 retained draft");
  if (capture) await one.screenshot({path:capture+"/conflict.png",fullPage:true});
  await one.reload();
  await expect(meeting(one)).toHaveValue("Peer change");

  // Fail just the first unconditional native GET after a stale write.
  let conflict = false, interrupted = false, resumed = false, writes = 0;
  const fault = createServer((req,res)=>{
    if (req.method==="POST") writes++;
    if (conflict && req.method==="GET") {
      if (!interrupted && !req.headers["if-none-match"]) {
        interrupted = true;
        setTimeout(()=>res.writeHead(503).end(),800);
        return;
      }
      if (interrupted && req.headers["if-none-match"]) resumed = true;
    }
    const upstream = request(servers[0].url+req.url,{method:req.method,headers:{...req.headers,host:new URL(servers[0].url).host}},reply=>{
      if (reply.statusCode===409) conflict=true;
      res.writeHead(reply.statusCode,reply.headers);
      reply.pipe(res);
    });
    upstream.on("error",()=>res.destroy());
    req.pipe(upstream);
  });
  fault.listen(0,"127.0.0.1");
  await once(fault,"listening");
  servers.push({close:()=>{ fault.close(); fault.closeAllConnections(); }});
  function native(probe) {
    const child = spawn("dist/Trailbook.app/Contents/MacOS/Trailbook",["--server-smoke","http://127.0.0.1:"+fault.address().port+new URL(one.url()).pathname],{
      timeout:30000,env:{...process.env,TRAILBOOK_SESSION:token,[probe]:"meeting"}
    });
    const done = once(child,"exit");
    let output = "";
    child.stdout.on("data", data => output += data);
    child.stderr.on("data", data => console.error(String(data).slice(0,300)));
    return { done, output: () => output };
  }
  const editor = native("TRAILBOOK_PROBE_FIELD");
  await expect.poll(editor.output,{timeout:12000}).toContain("watching");
  await meeting(one).fill("Creek gate");
  await save(one);
  const [exit] = await editor.done;
  console.log("SwiftUI",exit,editor.output().slice(0,100));
  expect(exit).toBe(0);
  for (const [index,page] of pages.entries()) {
    await expect(meeting(page)).toHaveValue("Creek gate via native");
    if (capture) await page.screenshot({path:capture+"/"+["vue","svelte"][index]+".png",fullPage:true});
  }
  if (capture) renameSync(capture+"/native-server.png",capture+"/native-sync.png");
  writes = 0;
  const draft = native("TRAILBOOK_PROBE_DRAFT");
  await expect.poll(draft.output,{timeout:12000}).toContain("draft ready");
  await meeting(two).fill("Other entrance");
  await save(two);
  const [result] = await draft.done;
  console.log(draft.output().slice(0,300));
  console.log("Draft POST count",writes,"interrupted",interrupted,"resumed",resumed);
  expect(result).toBe(0);
  expect(writes).toBe(2);
  expect([interrupted,resumed]).toEqual([true,true]);
  expect(draft.output()).toContain("recovered poll with draft");
  expect(draft.output()).toContain("reloaded Other entrance");
  expect(draft.output()).toContain("retained native draft");
  await expect(meeting(one)).toHaveValue("Other entrance");
  expect([...space.rows.values()][0].values.meeting).toBe("Other entrance");
  console.log("SwiftUI retained native draft and stale save did not overwrite peer");
  if (capture) renameSync(capture+"/native-server.png",capture+"/native-conflict.png");
  expect(space.rows.size).toBe(1);
  expect(errors).toEqual([]);
  console.log("Both pages received native save, one record, no page errors");
} finally {
  await browser.close();
  for (const service of servers) await service.close();
}
