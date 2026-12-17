import { chromium, expect } from "@playwright/test";
import { buildDocument } from "./check.mjs";
import { readFileSync } from "node:fs";

const { app, digest } = buildDocument();
const items = process.env.TRAILBOOK_DATA ? JSON.parse(readFileSync(process.env.TRAILBOOK_DATA))
  : JSON.parse(readFileSync(new URL("./app.json", import.meta.url))).items;
const browser = await chromium.launch();
async function exercise(target, filename) {
  console.log(target);
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => { errors.push(error.message); console.error(error); });
  page.setDefaultTimeout(4000);
  await page.goto(new URL("./dist/" + filename, import.meta.url).href);
  await expect(page).toHaveTitle(app.title);
  await expect(page.locator("meta[name=source-sha256]")).toHaveAttribute("content",
    digest);
  const go = async (name, heading) => {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("heading")).toHaveText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    console.log(name, "→", heading);
  };
  const route = page.getByRole("textbox", { name: "Trail or destination" });
  const water = page.getByRole("switch", { name: "Water and snacks" });
  const theme = page.getByRole("button", { name: "Day / Night" });
  const capture = async name => {
    if (!process.env.TRAILBOOK_CAPTURE) return;
    await page.setViewportSize({ width: 640, height: 830 });
    await page.mouse.move(1, 1);
    await page.screenshot({ path: process.env.TRAILBOOK_CAPTURE + "/" + target + "-" + name + ".png", animations: "disabled", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
  };
  const details = page.getByRole("button", { name: "Details →" });
  await expect(details).toHaveCount(items.length);
  for (const mode of ["day", "night"]) {
    await capture(mode + "-home");
    await page.getByRole("button", { name: /^Sort: / }).click();
    await expect(details).toHaveCount(items.length);
    await capture(mode + "-sorted");
    await page.getByRole("button", { name: /^Level: / }).click();
    await expect(details).toHaveCount(items.filter(item => item.level === items[0].level).length);
    await capture(mode + "-filtered");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await theme.click();
  }
  if (!items.length) await expect(page.getByText(/No hikes yet/)).toBeVisible();
  for (const [i, item] of items.entries()) {
    await details.nth(i).click();
    await expect(page.getByRole("heading")).toHaveText(item.name);
    await expect(page.getByText(item.description, {exact:true})).toBeVisible();
    await capture("day-trail-" + item.id);
    await theme.click();
    await expect(page.locator("[data-theme]")).toHaveAttribute("data-theme", "night");
    await expect(page.getByRole("heading")).toHaveText(item.name);
    const accent = app.themes.night.accent.match(/[0-9a-f]{2}/gi).map(hex => parseInt(hex, 16));
    await expect(page.getByRole("button", { name: "Plan this hike" })).toHaveCSS("background-color", "rgb(" + accent.join(", ") + ")");
    await capture("night-trail-" + item.id);
    await go("Plan this hike", "Where are you headed?");
    await expect(route).toHaveValue(item.name);
    await theme.click();
    await expect(route).toHaveValue(item.name);
    await go("Back", "Find a day hike");
  }
  await go("Plan a hike", "Where are you headed?");
  await route.fill("Heather Lake");
  await page.locator('input[name="time"]').fill("08:30");
  await go("Check your pack", "Pack checklist");
  await expect(water).not.toBeChecked();
  await page.getByText("Water and snacks", { exact: true }).click();
  await expect(water).toBeChecked();
  await go("Review trip", "Your day hike");
  await theme.click();
  const muted = app.themes.night.muted.match(/[0-9a-f]{2}/gi).map(hex => parseInt(hex, 16));
  await expect(page.getByText("Water and snacks", { exact: true })).toHaveCSS("color", "rgb(" + muted.join(", ") + ")");
  await capture("night-review");
  await theme.click();
  await expect(route).toHaveValue("Heather Lake");
  await expect(page.locator('input[name="time"]')).toHaveValue("08:30");
  await expect(water).toBeChecked();
  await expect(page.getByRole("switch", {name:"Offline map"})).not.toBeChecked();
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, animations: "disabled", fullPage: true });
  await route.fill("Snow Lake");
  await go("Return home", "Find a day hike");
  await go("Open checklist", "Pack checklist");
  await expect(water).toBeChecked();
  await go("Back", "Where are you headed?");
  await expect(route).toHaveValue("Snow Lake");
  await go("Back", "Find a day hike");
  await page.reload();
  await go("Open checklist", "Pack checklist");
  await expect(water).not.toBeChecked();
  expect(errors).toEqual([]);
  await page.close();
}
try {
  await exercise("vue", "Trailbook.html");
  await exercise("svelte", "Trailbook-Svelte.html");
} finally {
  await browser.close();
}
