import { chromium, expect } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFileSync, renameSync, readFileSync } from "node:fs";
import { serve } from "./http.mjs";
import { discover } from "../routes.mjs";

const out = process.env.TRAILBOOK_CAPTURE;
if (!out) throw Error("Set TRAILBOOK_CAPTURE to a capture directory");
const browser = await chromium.launch();
const viewport = { width: 640, height: 830 };
async function native(url, name, expected, version) {
  const { stdout } = await promisify(execFile)("dist/Trailbook.app/Contents/MacOS/Trailbook", ["--server-smoke", url], { timeout: 20000 });
  console.log(name, stdout.split("\n")[0]);
  expect(stdout).toContain(expected);
  expect(stdout).toContain(version);
  renameSync(out + "/native-server.png", out + "/" + name + ".png");
}
async function exercise(target, service) {
  const { url } = service;
  const page = await browser.newPage({ viewport, javaScriptEnabled: false });
  page.setDefaultTimeout(4500);
  const go = async name => page.getByRole("link", { name, exact: true }).click();
  await page.goto(url);
  await expect(page.locator("h1")).toHaveText("Find a day hike");
  await go("Next");
  await expect(page.getByText("Copper Peak")).toBeVisible();
  await go("Previous");
  await go("Level: All");
  await expect(page.getByText(/1 of 3 hikes/)).toBeVisible();
  await go("Sort: Guide order");
  await go("Details →");
  await expect(page.locator("h1")).toHaveText("Fern Hollow");
  console.log(target, "no JS paging/filtering/sorting and detail navigation");
  const detail = url + "/hikes/mirror?filter=Easy";
  const response = await page.goto(detail);
  const html = await response.text();
  expect(html).toContain("Mirror Tarn");
  expect(html).not.toContain("Fern Hollow");
  expect(html).not.toContain("<script");
  writeFileSync(out + "/" + target + "-detail.html", html);
  await page.screenshot({ path: out + "/" + target + "-detail.png" });
  await go("Day / Night");
  await expect(page.locator("main")).toHaveAttribute("data-theme","night");
  await page.screenshot({ path: out + "/" + target + "-night.png" });
  if (target === "vue") {
    await native(detail, "native-detail", "Mirror Tarn", service.version);
    await native(page.url(), "native-night", "Mirror Tarn", service.version);
  }
  await page.close();

  const live = await browser.newPage({ viewport });
  live.setDefaultTimeout(4500);
  const errors = [];
  live.on("pageerror", e => { console.error(e.stack); errors.push(e.message); });
  live.on("console", m => { if (["error","warning"].includes(m.type())) { console.error(m.text()); errors.push(m.text()); } });
  await live.goto(url + "/review?selected=mirror");
  const full = readFileSync(target === "vue" ? "dist/Trailbook.html" : "dist/Trailbook-Svelte.html", "utf8");
  const bytes = Buffer.byteLength(full.slice(full.indexOf("<script>") + 8, full.lastIndexOf("</script>")));
  const resources = await live.evaluate(() => performance.getEntriesByType("resource").filter(r => r.initiatorType === "script").map(r => r.decodedBodySize));
  console.log(target, { fullInlineScriptBytes: bytes, partialScriptBytes: resources });
  expect(resources.length).toEqual(1);
  expect(resources[0]).toBeGreaterThan(0);
  expect(resources[0]).toBeLessThan(bytes);
  const field = live.locator('input[name="route"]');
  await expect(field).toHaveValue("Mirror Tarn");
  const ids = await live.locator("[id]").evaluateAll(nodes => nodes.map(n => n.id));
  expect(new Set(ids).size).toEqual(ids.length);
  expect(await live.locator("label").evaluateAll(labels => labels.length > 1 && labels.every(label => label.control?.closest("[data-island]") === label.closest("[data-island]")))).toBe(true);
  const hydrated = live.locator("[data-hydrated]");
  await expect(hydrated).toHaveCount(0);
  await live.evaluate(() => {
    window.before = Array.from(document.querySelectorAll("input,h1"));
    document.querySelector('input[name="route"]').value = "Draft";
    window.changes = 0;
    document.addEventListener("change", event => { if (event.target.name === "water") window.changes++; });
  });
  const update = discover();
  update.app.title = "Trailbook revised";
  update.files["hikes/[id].json"].tree["fsds.Stack"].props.children[1]["fsds.Stack"].props.children[0]["fsds.Text"].props.children = "Published · {{area}}";
  update.app.items[1].name = "Lake Alder";
  const version = await service.publish(update);
  await field.focus();
  await expect(hydrated).toHaveCount(1);
  await expect(field).toHaveValue("Draft");
  await live.getByText("Water and snacks", { exact: true }).click();
  await expect(live.locator('input[name="water"]')).toBeChecked();
  await expect(hydrated).toHaveCount(2);
  expect(await live.evaluate(() => window.changes)).toBe(1);
  expect(await live.evaluate(() => window.before.every(node => node.isConnected))).toBe(true);
  expect(errors).toEqual([]);
  await live.screenshot({ path: out + "/" + target + "-hydrated.png" });
  console.log(target, "two active fields, unique ids", ids, "one change; draft retained");
  const revised = await (await fetch(detail)).text();
  expect(revised).toContain("Published · Silver Basin");
  await live.reload();
  await expect(live).toHaveTitle("Trailbook revised");
  await expect(field).toHaveValue("Lake Alder");
  if (target === "vue") await native(detail, "native-published", "Lake Alder", version);
  service.rollback();
  await live.reload();
  await expect(field).toHaveValue("Mirror Tarn");
  console.log(target, "published", version, "restored", service.version);
  await live.goto(url + "/route?selected=fern");
  await expect(field).toHaveValue("Fern Hollow");
  await live.locator('input[name="time"]').fill("08:30");
  await live.getByRole("link", { name: "Check your pack" }).click();
  await live.getByText("Water and snacks", { exact: true }).click();
  await live.getByRole("link", { name: "Review trip" }).click();
  await expect(live.locator('input[name="time"]')).toHaveValue("08:30");
  await expect(live.locator('input[name="water"]')).toBeChecked();
  await live.goto(url + "/review?selected=copper");
  await expect(live.locator('input[name="time"]')).toHaveValue("");
  await expect(live.locator('input[name="water"]')).not.toBeChecked();
  expect(errors).toEqual([]);
  console.log(target, "draft restored across planner links and isolated by record");
  await live.goto(detail);
  expect(await live.evaluate(() => performance.getEntriesByType("resource").filter(r => r.initiatorType === "script").length)).toBe(0);
  await live.close();
}
try {
  for (const target of ["vue", "svelte"]) {
    const service = await serve({ target, size: 2 });
    try { await exercise(target, service); } finally { await service.close(); }
  }
} finally { await browser.close(); }
