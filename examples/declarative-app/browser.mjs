import { chromium, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./app.json", import.meta.url));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => { errors.push(error.message); console.error(error); });
  page.setDefaultTimeout(4000);
  await page.goto(new URL("./dist/Trailbook.html", import.meta.url).href);
  await expect(page).toHaveTitle(JSON.parse(source).title);
  await expect(page.locator("meta[name=source-sha256]")).toHaveAttribute("content",
    createHash("sha256").update(source).digest("hex"));
  const go = async (name, heading) => {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("heading")).toHaveText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    console.log(name, "→", heading);
  };
  const route = page.getByRole("textbox", { name: "Trail or destination" });
  const water = page.getByRole("switch", { name: "Water and snacks" });
  await go("Plan a hike", "Where are you headed?");
  await route.fill("Heather Lake");
  await page.locator('input[name="time"]').fill("08:30");
  await go("Check your pack", "Pack checklist");
  await expect(water).not.toBeChecked();
  await page.getByText("Water and snacks", { exact: true }).click();
  await expect(water).toBeChecked();
  await go("Review trip", "Your day hike");
  await expect(route).toHaveValue("Heather Lake");
  await expect(page.locator('input[name="time"]')).toHaveValue("08:30");
  await expect(water).toBeChecked();
  await expect(page.getByRole("switch", {name:"Offline map"})).not.toBeChecked();
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
  await route.fill("Snow Lake");
  await go("Return home", "Plan a day outside");
  await go("Open checklist", "Pack checklist");
  await expect(water).toBeChecked();
  await go("Back", "Where are you headed?");
  await expect(route).toHaveValue("Snow Lake");
  await go("Back", "Plan a day outside");
  await page.reload();
  await go("Open checklist", "Pack checklist");
  await expect(water).not.toBeChecked();
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
