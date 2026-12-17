import { chromium, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { workspace } from "./account.mjs";
import { serve } from "./http.mjs";
import { discover } from "../routes.mjs";

const require = createRequire(import.meta.url);
const axe = createRequire(require.resolve("vitest-axe")).resolve("axe-core/axe.min.js");
const capture = process.env.TRAILBOOK_CAPTURE;
const browser = await chromium.launch();
const issues = [];
try {
  for (const target of ["vue","svelte"]) {
    const input = discover();
    function variant(node) {
      if (node?.action === "save") node.props.variant = "secondary";
      if (node && typeof node === "object") Object.values(node).forEach(variant);
    }
    variant(input.files);
    const space = workspace();
    const token = space.issue(input.records.account.name);
    const service = await serve({target,space,input});
    try {
      const page = await browser.newPage({extraHTTPHeaders:{authorization:"Bearer "+token},viewport:{width:390,height:850},reducedMotion:"reduce"});
      page.setDefaultTimeout(5000);
      page.on("pageerror",e=>issues.push(e.message));
      const key = k => page.keyboard.press(k);
      const shot = async name => {
        if (capture) await page.screenshot({path:capture+"/"+target+"-"+name+".png",fullPage:true});
        console.log(target,name,await page.locator("body").ariaSnapshot());
        await page.addScriptTag({path:axe});
        const violations = await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.impact,v.nodes.map(n=>n.failureSummary)]));
        console.log(target,name,JSON.stringify(violations));
        issues.push(...violations.filter(v=>["critical","serious"].includes(v[1])));
      };
      async function tabTo(el) {
        for (let i=0;i<24;i++) {
          if (await el.evaluate(e=>e===document.activeElement)) return;
          await key("Tab");
        }
        await expect(el).toBeFocused();
      }
      await page.goto(service.url+"/hikes/fern");
      await tabTo(page.getByRole("link",{name:"Schedule a trip"}));
      await key("Enter");
      const save = page.getByRole("button",{name:"Save trip"});
      const date = page.locator('input[name="date"]');
      const meeting = page.locator('input[name="meeting"]');
      const status = page.getByRole("status");
      await expect(save).toHaveClass(/button--secondary/);
      await tabTo(date);
      await page.keyboard.type("2027-02-30");
      await tabTo(save);
      await key("Enter");
      await expect(date).toHaveAttribute("aria-invalid","true");
      await expect(date).toBeFocused();
      await shot("invalid");
      await key("ControlOrMeta+a");
      await page.keyboard.type("2027-02-20");
      await tabTo(meeting);
      await page.keyboard.type("Trailhead");
      await tabTo(page.locator('input[name="packed"]'));
      await key("Space");
      await tabTo(save);
      let fail = true;
      await page.route("**/trips/new",async route=>{
        if (!fail || route.request().method()!=="POST") return route.continue();
        fail=false;
        await expect(save).toHaveAttribute("aria-busy","true");
        await expect(date).toBeDisabled();
        await route.abort();
      });
      await key("Enter");
      await expect(status).toContainText("Save failed");
      await expect(meeting).toHaveValue("Trailhead");
      await tabTo(save);
      await key("Enter");
      await expect(status).toHaveText("Saved");
      await expect(save).toBeFocused();
      await expect(page.locator(".toast")).toBeVisible();
      await shot("saved");
      const peer = async label => {
        const version = (await page.request.get(page.url())).headers()["x-trail-version"];
        const res = await page.request.post(page.url(), {data:{version,values:{date:"2027-03-11",meeting:label,packed:false}}});
        expect(res.status()).toBe(200);
      };
      await tabTo(meeting);
      await peer("Peer");
      await expect(meeting).toHaveValue("Peer");
      await expect(meeting).toBeFocused();
      await key("End");
      await page.keyboard.type(" draft");
      await peer("Latest");
      await expect(status).toContainText("Updated elsewhere");
      await tabTo(save);
      const dialog = page.getByRole("dialog",{name:input.records.feedback.dialog.title});
      await key("Enter");
      await expect(dialog).toBeVisible();
      await shot("dialog");
      for(const k of ["Tab","Tab","Shift+Tab"]) {
        await key(k);
        expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);
      }
      await key("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(save).toBeFocused();
      await expect(meeting).toHaveValue("Peer draft");
      await key("Enter");
      await tabTo(dialog.getByRole("button",{name:"Load saved version"}));
      await key("Enter");
      await expect(meeting).toHaveValue("Latest");
      await expect(dialog).toHaveCount(0);
      console.log(target,"keyboard conflict, retry and reload passed");
    } finally { await service.close(); }
  }
  expect(issues).toEqual([]);
} finally { await browser.close(); }
