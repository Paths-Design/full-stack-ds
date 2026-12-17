// Probe generated component behavior independently of the admitted page grammar.
import { build } from "vite";
import { svelte } from "../svelte/plugins.mjs";
import { chromium, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";

async function bundle(name, ssr, code) {
  const root = fileURLToPath(new URL("../" + name + "/", import.meta.url));
  const entry = root + "dialog-entry.js";
  const result = await build({
    root, configFile: false, logLevel: "error", ssr: { noExternal: true },
    plugins: [{
      name: "probe",
      resolveId: id => id === entry ? entry : null,
      load: id => id === entry ? code : null,
    }, ...(name === "svelte" ? [svelte()] : [])],
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, ...(ssr ? { ssr: entry } : { lib: { entry, formats: ["es"] } }) },
  });
  return (Array.isArray(result) ? result[0] : result).output[0].code;
}

const browser = await chromium.launch();
try {
  for (const name of ["vue", "svelte"]) {
    const vue = name === "vue";
    const source = await bundle(name, true, vue ?
      'import {application} from "./dialog-probe.js"; import {renderToString} from "vue/server-renderer"; const c={};export async function run(){const main=await renderToString(application(),c);return {main,portal:c.teleports?.body??""}}' :
      'import Probe from "./DialogProbe.svelte";import {render} from "svelte/server"; export function run(){return {main:render(Probe).body,portal:""}}');
    const path = new URL("../dist/" + name + "-dialog-probe.mjs", import.meta.url);
    writeFileSync(path, source);
    const serverErrors = [];
    const report = console.error;
    let output;
    try {
      console.error = (...values) => { serverErrors.push(String(values[0])); report(...values); };
      output = await (await import(path)).run();
    } finally { console.error = report; }
    expect(serverErrors).toEqual([]);
    const {main,portal} = output;
    // Vue hydrates body teleports from its first child. Put their anchors
    // before the root so hydration cannot create a second copy of the field.
    const html = "<!doctype html><body>" + portal + "<main>" + main + "</main></body>";
    if (process.env.TRAILBOOK_CAPTURE) writeFileSync(process.env.TRAILBOOK_CAPTURE + "/" + name + "-dialog.html", html);
    console.log(name, "dialog in main", main.includes('role="dialog"'), "in portal", portal.includes('role="dialog"'));
    const page = await browser.newPage();
    const messages = [];
    page.on("pageerror", e => messages.push(e.message));
    page.on("console", m => { if (["warning","error"].includes(m.type())) messages.push(m.text()); });
    await page.setContent(html);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await page.evaluate(() => { window.original = document.querySelector("input"); });
    const client = await bundle(name, false, vue ?
      'import {application} from "./dialog-probe.js";application().mount("main");' :
      'import Probe from "./DialogProbe.svelte";import {hydrate} from "svelte";hydrate(Probe,{target:document.querySelector("main"),recover:false});');
    await page.addScriptTag({ type: "module", content: client });
    await page.getByRole("textbox", { name: "Departure", exact: true }).fill("08:30", {timeout:3000});
    expect(await page.evaluate(() => window.original === document.querySelector("input"))).toBe(true);
    expect(await page.locator('input[name="time"]').count()).toBe(1);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    console.log(name, "hydration diagnostics", messages);
    expect(messages).toEqual([]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    console.log(name, "retained input and dismissed with Escape");
    await page.close();
  }
} finally { await browser.close(); }
