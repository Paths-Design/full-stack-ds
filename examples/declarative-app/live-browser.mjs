import { readSource } from "./routes.mjs";
import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const source = readSource();
const [fern, mirror] = source.items;
const records = [
  { ...mirror, id: "z", name: "Zebra Bluff", level: "Easy", distance: "2 mi" },
  { ...fern, id: "a", name: "Alder Run", distance: "3 km" },
  { ...mirror, id: "c", name: "Cloud Ridge", distance: "1 mi" },
];

const browser = await chromium.launch();
try {
  for (const filename of ["Trailbook.html", "Trailbook-Svelte.html"]) {
    const page = await browser.newPage({ offline: true, viewport: { width: 640, height: 900 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    // Chromium denies private storage on file: URLs. Give the identical
    // offline artifact a secure test origin without opening a network port.
    const origin = "https://trailbook.test/";
    await page.route(origin, route => route.fulfill({
      contentType: "text/html", body: readFileSync(new URL("./dist/" + filename, import.meta.url)),
    }));
    await page.goto(origin);
    const click = name => page.getByRole("button", { name, exact: true }).click();
    const rows = page.locator(".trail-panel");
    const save = async data => page.evaluate(async text => {
      const writer = await window.testFile.createWritable();
      await writer.write(text);
      await writer.close();
    }, typeof data === "string" ? data : JSON.stringify(data));
    // Replace only the picker dialog. The watcher reads real File snapshots
    // after independent writes to the browser's private file system.
    await page.evaluate(async () => {
      const dir = await navigator.storage.getDirectory();
      window.testFile = await dir.getFileHandle("hikes.json", { create: true });
      window.showOpenFilePicker = async () => [window.testFile];
    });
    await save(records);
    await click("Open JSON");
    await expect(page.getByRole("status")).toHaveText("Watching hikes.json");
    await expect(rows).toContainText(["Zebra Bluff", "Alder Run", "Cloud Ridge"]);
    await click("Level: All");
    await expect(rows).toHaveCount(2);
    await expect(page.getByText("2 of 3 hikes · Areas: 2")).toBeVisible();
    await click("Sort: Guide order");
    await expect(rows).toContainText(["Alder Run", "Zebra Bluff"]);
    await click("Sort: A–Z");
    await expect(rows).toContainText(["Alder Run", "Zebra Bluff"]);
    await click("Day / Night");
    await rows.first().getByRole("button").click();
    await expect(page.getByRole("heading")).toHaveText("Alder Run");
    await save("{");
    await expect(page.getByRole("status")).toContainText("Keeping");
    await expect(page.getByRole("heading")).toHaveText("Alder Run");
    await save([records[0], { ...records[1], name: "Alder Falls" }]);
    await expect(page.getByRole("heading")).toHaveText("Alder Falls");
    await click("← All hikes");
    await expect(rows).toContainText(["Alder Falls", "Zebra Bluff"]);
    await expect(page.getByRole("button", { name: "Sort: Shortest" })).toBeVisible();
    await expect(page.locator("[data-theme]")).toHaveAttribute("data-theme", "night");
    await rows.first().getByRole("button").click();
    await save([]);
    await expect(page.getByText(/No hikes yet/)).toBeVisible();
    const revised = structuredClone(source);
    revised.collection.filter.field = "area";
    revised.collection.derived.areas.distinct = "level";
    revised.collection.sort = [{ field: "name", label: "Name" }];
    await save(revised);
    await click("Area: All");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Fern Hollow");
    await click("Plan a hike");
    const time = page.locator('input[name="time"]');
    await time.fill("08:30");
    const changed = structuredClone(revised);
    const changedPages = [];
    function visit(node, name) {
      if (node.$each) {
        visit(node.$each, name);
        visit(node.empty, name);
        return;
      }
      const field = node["fsds.Field"];
      if (field?.props.name === "time") {
        expect(field.slots.control["fsds.Input"].props.name).toBe("time");
        field.slots.control = { "fsds.Switch": { props: { name: "time", defaultChecked: false } } };
        changedPages.push(name);
      }
      for (const child of node["fsds.Stack"]?.props.children ?? []) visit(child, name);
    }
    for (const page of changed.pages) visit(page.tree, page.name);
    expect(changedPages.sort()).toEqual(["review", "route"]);
    await save(changed);
    const toggle = page.getByRole("switch");
    await expect(toggle).toHaveCount(1);
    await expect(toggle).not.toBeChecked();
    await toggle.press("Space");
    await expect(toggle).toBeChecked();
    await save(revised);
    await expect(time).toHaveValue("08:30");
    await click("Back");
    await click("Reset");
    await expect(rows).toHaveCount(3);
    await expect(page.getByRole("status")).toHaveCount(0);
    await page.evaluate(() => { window.showOpenFilePicker = undefined; });
    const chooser = page.waitForEvent("filechooser");
    await click("Open JSON");
    await (await chooser).setFiles({ name: "single.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify([mirror])) });
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Mirror Tarn");
    expect(errors).toEqual([]);
    console.log(filename, "replacement, filter, ordering, derived count, invalid edit, recovery, removal, rule reload, fallback passed");
    await page.close();
  }
} finally {
  await browser.close();
}
