import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

type Stop = [(number | string)[], number];
const read = (file: string, digest: string) => {
  const bytes = readFileSync("scripts/analytical-inventory/hierarchy/" + file);
  if (createHash("sha256").update(bytes).digest("hex") !== digest) throw Error("Changed hierarchy oracle " + file);
  return JSON.parse(bytes.toString());
};
const plan = read("web-expected.json", "d71753f6187262a6688de9c6d11a3a0cba6b70aadc157102c8715afee9c248c2");
const basis = read("expected.json", plan.digest);
const original = { columns: basis.columns, unit: basis.unit, base: basis.stock, other: basis.alternate, from: "base" };
const rebound = { ...original, from: "other" };
const holdout = { columns: basis.holdout.columns, unit: basis.holdout.unit, base: basis.holdout.stock, from: "base" };
const root = (page: Page) => page.getByRole("region", { name: "Stock inventory", exact: true });
const post = async (page: Page, info: TestInfo, name: string, hierarchy: unknown) => {
  const panel = root(page);
  const payload = name === "ambiguous" ? { hierarchy, population: [] } : { hierarchy };
  await panel.getByLabel("Inventory JSON").setInputFiles({
    name: "grouped.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(panel.locator('table, [data-hierarchy], [data-inventory-mark], [role="toolbar"]')).toHaveCount(0);
  const reply = page.waitForResponse(r => r.url().endsWith("/__fsds/inventory") && r.request().method() === "POST");
  await panel.getByRole("button", { name: "Analyze file" }).click();
  const response = await reply;
  const request = response.request().postDataJSON();
  const status = response.status();
  await info.attach(name + "-exchange", { contentType: "application/json",
    body: JSON.stringify({ request, status, response: await response.json() }) });
  expect(request).toEqual(JSON.parse(JSON.stringify(payload)));
  expect(status).toBe(name === "ambiguous" ? 400 : 200);
};

async function observe(page: Page, info: TestInfo, name: string, expected: Stop[], renamed = false, fault?: string) {
  const panel = root(page);
  await expect(panel.locator("[data-inventory-standing]")).toHaveText("selected");
  const section = panel.getByRole("region", { name: "Hierarchy results" });
  const table = section.getByRole("table");
  const unit = renamed ? plan.holdoutUnit : plan.unit;
  const [parent, child, measure] = renamed ? basis.holdout.columns : basis.columns;
  const headings = [parent, child, measure + " (" + unit + ")", parent + " subtotal (" + unit + ")"];
  const cells = expected.filter(([path]) => path.length === 2).flatMap(([path, value]) => {
    const total = expected.find(([p]) => p.length === 1 && p[0] === path[0])![1];
    return [JSON.stringify(path[0]), JSON.stringify(path[1]), String(value), String(total)];
  });
  const labels = expected.map(([path, value]) => JSON.stringify(path) + " · " + value + " " + unit);
  const stops = section.getByRole("button");
  await expect(stops).toHaveCount(expected.length);
  if (fault) await section.evaluate((element, change) => {
    const rows = element.querySelectorAll("tbody tr");
    const lines = element.querySelectorAll("li");
    switch (change) {
      case "parent": rows[1].querySelectorAll("td")[0].textContent = '"2"'; break;
      case "key": rows[0].querySelectorAll("td")[1].textContent = '"1"'; break;
      case "flatten": lines[2].textContent = "2/a/b · 4 cartons"; break;
      case "zero": rows[3].setAttribute("hidden", ""); break;
      case "unit": element.querySelectorAll("th")[2].textContent = "qty (kg)"; break;
      case "stale": lines[1].textContent = '["north",1] · 7 items'; break;
      default: throw Error(change);
    }
  }, fault);
  const navigation = [];
  await panel.getByRole("group", { name: "Scenario" }).getByRole("button").last().focus();
  for (let i = 0; i < expected.length; i++) {
    const stop = stops.nth(i);
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
    await expect(stop).toHaveAccessibleName(labels[i]);
    const status = section.getByRole("status");
    await expect(status).toHaveText(labels[i]);
    navigation.push([await stop.innerText(), await status.innerText()]);
  }
  const observed = {
    headings: await table.getByRole("columnheader").allInnerTexts(),
    cells: await table.getByRole("cell").allInnerTexts(),
    text: await section.getByRole("listitem").allInnerTexts(), navigation,
  };
  await info.attach(name + "-observed", { body: JSON.stringify(observed), contentType: "application/json" });
  const predicted = { headings, cells, text: labels, navigation: labels.map(x => [x, x]) };
  const mismatches = (Object.keys(predicted) as (keyof typeof predicted)[])
    .filter(peer => !isDeepStrictEqual(observed[peer], predicted[peer]));
  if (fault) {
    const affected = fault === "unit" ? "headings" : fault === "stale" || fault === "flatten" ? "text" : "cells";
    expect(mismatches).toEqual([affected]);
    return;
  }
  expect(observed).toEqual(predicted);
  if (name === "rebound") await info.attach("hierarchy-panel", { body: await section.screenshot(), contentType: "image/png" });
}

export function testHierarchy() {
  test("hierarchy keyboard entry observes a skipped parent", async ({ page }, info) => {
    const panel = root(page);
    await panel.getByText("Analyze a stock file", { exact: true }).click();
    await post(page, info, "entry", original);
    await observe(page, info, "entry", plan.original);
    const stops = panel.getByRole("region", { name: "Hierarchy results" }).getByRole("button");
    await stops.first().evaluate(button => { button.tabIndex = -1; });
    await panel.getByRole("group", { name: "Scenario" }).getByRole("button").last().focus();
    await page.keyboard.press("Tab");
    await expect(stops.nth(1)).toBeFocused();
    await expect(stops.first()).not.toBeFocused();
    await info.attach("entry-skipped", { body: await stops.nth(1).innerText(), contentType: "text/plain" });
  });

  test("hierarchy enforces the combined row limit and refuses malformed input", async ({ page }, info) => {
    const base = Array.from({ length: 500 }, (_, i) => ["north", i, 1]);
    const endpoint = new URL("/__fsds/inventory", page.url()).href;
    const accepted = await page.request.post(endpoint, { data: { hierarchy: { ...original, base, other: [] } } });
    expect(accepted.status()).toBe(200);
    const { result } = await accepted.json();
    expect(result.table.rows).toEqual(base.map(row => [...row, 500]));
    expect(result.walk.stops).toHaveLength(501);
    const invalid = {
      overflow: { base, other: [["south", 1, 1]] }, duplicateColumn: { columns: ["zone", "zone", "qty"] },
      extraField: { baseline: 1 }, unsafeKey: { base: [["x", 2 ** 53, 1]] },
      unsafeAmount: { base: [["x", 1, 2 ** 53]] }, extraValue: { base: [["x", 1, 3, 4]] },
    };
    for (const [name, change] of Object.entries(invalid)) {
      const response = await page.request.post(endpoint, { data: { hierarchy: { ...original, ...change } } });
      expect(response.status(), name).toBe(400);
      const body = await response.json();
      expect(body.kind).toBe("refused");
      expect(body).not.toHaveProperty("result");
      await info.attach(name, { body: JSON.stringify(body), contentType: "application/json" });
    }
  });

  for (const fault of ["parent", "key", "flatten", "zero", "unit", "stale"]) {
    test("hierarchy observer detects " + fault, async ({ page }, info) => {
      await root(page).getByText("Analyze a stock file", { exact: true }).click();
      const renamed = fault === "parent" || fault === "flatten";
      const expected = renamed ? plan.holdout : plan.rebound;
      await post(page, info, fault, renamed ? holdout : rebound);
      await observe(page, info, fault + "-intact", expected, renamed);
      await observe(page, info, fault, expected, renamed, fault);
    });
  }

  test("hierarchy preserves typed paths through rebind and renamed equal totals", async ({ page }, info) => {
    await root(page).getByText("Analyze a stock file", { exact: true }).click();
    for (const [name, input] of Object.entries({ original, rebound, holdout })) {
      await post(page, info, name, input);
      await observe(page, info, name, plan[name], name === "holdout");
    }
  });

  test("hierarchy clears all peers and recovers after each replacement", async ({ page }, info) => {
    const panel = root(page);
    await panel.getByText("Analyze a stock file", { exact: true }).click();
    const replacements = {
      missingSource: { ...original, base: undefined }, empty: { ...original, base: [] },
      wrongPrefix: { ...original, subtotal: "depot" }, duplicate: { ...original, base: [...basis.stock, basis.stock[0]] },
      mean: { ...original, op: "mean" }, ambiguous: original,
    };
    for (const [name, input] of Object.entries(replacements)) {
      await post(page, info, "before-" + name, original);
      await expect(panel.getByRole("region", { name: "Hierarchy results" }).getByRole("button")).toHaveCount(6);
      await post(page, info, name, input);
      const standing = panel.locator("[data-inventory-standing]");
      await expect(standing).toHaveText(new RegExp("^" + plan.replace[name] + "( · |$)"));
      await expect(panel.locator('table, [data-hierarchy], [data-inventory-mark], [role="toolbar"], [role="status"]')).toHaveCount(0);
      await expect(panel).not.toContainText("north");
      await info.attach(name + "-cleared", { body: await panel.innerText(), contentType: "text/plain" });
    }
    await post(page, info, "recovered", original);
    await observe(page, info, "recovered", plan.original);
  });

  test("hierarchy discards a late parsed response after a new binding", async ({ page }, info) => {
    const panel = root(page);
    await panel.getByText("Analyze a stock file", { exact: true }).click();
    // Hold the real parsed body past cancellation, including when fetch already resolved.
    await page.evaluate(() => {
      const parse = Response.prototype.json;
      let first = true;
      Response.prototype.json = async function () {
        const data = await parse.call(this);
        if (first && this.url.endsWith("/__fsds/inventory")) {
          first = false;
          document.body.dataset.held = data.kind;
          await new Promise<void>(resolve => window.addEventListener("release-hierarchy", () => resolve(), { once: true }));
          document.body.dataset.released = "yes";
        }
        return data;
      };
    });
    await post(page, info, "held", original);
    await expect(page.locator("body")).toHaveAttribute("data-held", "hierarchy");
    await expect(panel.locator("[data-inventory-standing]")).toHaveText("Analyzing stock file");
    await post(page, info, "new", rebound);
    await expect(panel.locator("[data-inventory-standing]")).toHaveText("selected");
    await page.evaluate(() => window.dispatchEvent(new Event("release-hierarchy")));
    await expect(page.locator("body")).toHaveAttribute("data-released", "yes");
    await observe(page, info, "late", plan.rebound);
  });
}
