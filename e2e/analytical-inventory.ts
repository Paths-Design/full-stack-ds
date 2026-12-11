import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

type StockRow = [region: string, key: string | number, value: number];

// An independently authored ledger. The observer reads the public UI and
// actual CSS geometry. It imports no producer, fixtures or artifact decoder.
const monday: StockRow[] = [["West", "Seattle", 100], ["West", "Portland", 80], ["East", "Boston", 60]];
const tuesday: StockRow[] = [["West", "Seattle", 120], ["West", "Portland", 90], ["East", "Boston", 70]];
const typed: StockRow[] = [["West", 1, 2], ["West", "1", 3]];

const label = ([region, key]: StockRow) => `${region} / ${JSON.stringify(key)}`;
const sentence = ([region, key, value]: StockRow) => {
  const location = String(key) === "1" ? `${typeof key} ${key}` : key;
  return `${region} / ${location}: ${value} items`;
};

async function observeInventory(root: Locator, rows: StockRow[], metric = true) {
  const record = await root.evaluate(region => {
    const shown = (node: Element) => node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const text = (node: Element) => shown(node) && node instanceof HTMLElement ? node.innerText.trim() : null;
    const matching = (selector: string) => [...region.querySelectorAll(selector)];
    return {
      headers: matching('table[aria-label="Stock records"] th').map(text),
      cells: matching('table[aria-label="Stock records"] tbody tr').map(row => [...row.querySelectorAll("td")].map(text)),
      sentences: matching('section[aria-label="Inventory text"] li').map(text),
      navigation: matching('[role="toolbar"] button').map(text),
      readout: matching('[role="status"]').map(text),
      scale: matching("[data-inventory-scale]").map(text),
      marks: matching("[data-inventory-mark]").map(mark => {
        const box = mark.getBoundingClientRect();
        return {
          label: text(mark.closest("li")!.querySelector("[data-inventory-mark-label]")!),
          description: mark.getAttribute("aria-label"),
          value: text(mark.closest("li")!.querySelector("[data-inventory-mark-value]")!),
          origin: box.left - mark.closest("ol")!.getBoundingClientRect().left,
          width: box.width,
          height: box.height,
          visible: shown(mark),
        };
      }),
    };
  });
  const equal = (actual: unknown, expected: unknown) => JSON.stringify(actual) === JSON.stringify(expected);
  const expectedText = rows.map(sentence);
  const expectedLabels = rows.map(label);
  const issues: string[] = [];
  if (!equal(record.headers, ["Region", "Location key", "Stock (items)"])) issues.push("table heading or unit");
  if (!equal(record.cells, rows.map(([region, key, value]) => [region, JSON.stringify(key), String(value)]))) issues.push("table identity or value");
  if (!equal(record.sentences, expectedText)) issues.push("text identity, value or unit");
  if (!equal(record.navigation, expectedLabels)) issues.push("navigation identity or order");
  if (!equal(record.readout, expectedText.slice(0, 1))) issues.push("navigation readout");
  if (!equal(record.scale, metric ? ["2 CSS px per unit · items"] : [])) issues.push("scale or unit");
  if (!equal(record.marks.map(mark => mark.label), metric ? expectedLabels : [])) issues.push("mark identity or order");
  if (!equal(record.marks.map(mark => mark.description), metric ? expectedText : [])) issues.push("mark accessible value or unit");
  if (!equal(record.marks.map(mark => mark.value), metric ? rows.map(row => String(row[2])) : [])) issues.push("mark visible value");
  if (metric && record.marks.some((mark, i) => !rows[i] || !mark.visible || mark.height <= 0 || mark.height !== record.marks[0].height || Math.abs(mark.width - rows[i][2] * 2) > 0.01 || Math.abs(mark.origin - record.marks[0].origin) > 0.01)) issues.push("metric extent or origin");
  return { ...record, issues };
}

export function testInventory() {
  test("stock inventory preserves typed values, task updates and navigable order", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    const picker = root.getByRole("group", { name: "Scenario" });
    const navigation = root.getByRole("region", { name: "Inventory navigation" });
    const toolbar = navigation.getByRole("toolbar", { name: "Inventory locations" });
    const live = navigation.getByRole("status");
    const records: Record<string, Awaited<ReturnType<typeof observeInventory>>> = {};
    const navigationTrees: Record<string, string> = {};

    const select = async (name: string) => {
      const choice = picker.getByRole("button", { name, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
    };
    for (const [name, rows, metric] of [
      ["Monday", monday, true],
      ["Tuesday", tuesday, true],
      ["Ascending", [...tuesday].reverse(), true],
      ["West", tuesday.slice(0, 2), true],
      ["Readback", tuesday, false],
      ["Typed", typed, true],
    ] as const) {
      await select(name);
      await expect(root.locator("[data-inventory-standing]")).toHaveText(/^selected(?:$| · )/);
      await expect(root.getByRole("table", { name: "Stock records" })).toBeVisible();
      records[name] = await observeInventory(root, rows, metric);
      expect(records[name].issues, name).toEqual([]);

      const first = toolbar.getByRole("button", { name: label(rows[0]), exact: true });
      const last = toolbar.getByRole("button", { name: label(rows[rows.length - 1]), exact: true });
      await expect(toolbar.locator('button[tabindex="0"]')).toHaveCount(1);
      await picker.getByRole("button").last().focus();
      if (metric) {
        await page.keyboard.press("Tab");
        await expect(root.getByRole("region", { name: "Inventory chart scale and bars" })).toBeFocused();
      }
      await page.keyboard.press("Tab");
      await expect(first).toBeFocused();
      await expect(live).toHaveText(sentence(rows[0]));
      await page.keyboard.press("End");
      await expect(last).toBeFocused();
      await expect(live).toHaveText(sentence(rows[rows.length - 1]));
      await page.keyboard.press("ArrowRight");
      await expect(first).toBeFocused();
      await page.keyboard.press("ArrowRight");
      const second = toolbar.getByRole("button", { name: label(rows[1]), exact: true });
      await expect(second).toBeFocused();
      await expect(second).toHaveAttribute("tabindex", "0");
      await expect(live).toHaveText(sentence(rows[1]));
      await page.keyboard.press("Home");
      await expect(first).toBeFocused();
      navigationTrees[name] = await navigation.ariaSnapshot();
    }

    const dispositions: Record<string, string> = {};
    for (const [name, status] of [["Invalid", "refused"], ["Missing", "unproven"], ["Empty", "empty"], ["Unsupported", "unsupported"]]) {
      await select("Monday");
      await expect(toolbar).toBeVisible();
      await select(name);
      const standing = root.locator("[data-inventory-standing]");
      await expect(standing).toHaveText(new RegExp(`^${status}(?:$| · )`));
      dispositions[name] = await standing.innerText();
      await expect(root.locator('[data-inventory-mark], table, [role="toolbar"], [aria-label="Inventory text"]')).toHaveCount(0);
      await expect(root.getByRole("button", { name: /Seattle|Portland|Boston/ })).toHaveCount(0);
    }

    await select("Tuesday");
    for (const width of [920, 1280]) {
      await page.setViewportSize({ width, height: 1600 });
      const result = await observeInventory(root, tuesday);
      expect(result.issues).toEqual([]);
      records[`Tuesday-${width}`] = result;
      const path = info.outputPath(`stock-inventory-${width}.png`);
      await root.screenshot({ path });
      await info.attach(`inventory-render-${width}`, { path, contentType: "image/png" });
    }
    await info.attach("inventory-observations", { body: JSON.stringify({ records, dispositions, navigationTrees }, null, 2), contentType: "application/json" });
  });

  test("stock inventory detects area distortion with correct widths", async ({ page }) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    expect((await observeInventory(root, monday)).issues).toEqual([]);
    await root.locator("[data-inventory-mark]").nth(1).evaluate((mark: HTMLElement) => { mark.style.height = "2rem"; });
    expect((await observeInventory(root, monday)).issues).toEqual(["metric extent or origin"]);
  });

  test("stock inventory observer rejects a wrong value shared by every output", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    await root.getByRole("group", { name: "Scenario" }).getByRole("button", { name: "Monday" }).click();
    expect((await observeInventory(root, monday)).issues).toEqual([]);
    await root.evaluate(region => {
      const mark = region.querySelector<HTMLElement>("[data-inventory-mark]")!;
      const badText = "West / Seattle: 99 items";
      mark.style.width = "198px";
      mark.setAttribute("aria-label", badText);
      region.querySelector("[data-inventory-mark-value]")!.textContent = "99";
      region.querySelector("table tbody td:last-child")!.textContent = "99";
      region.querySelector('[aria-label="Inventory text"] li')!.textContent = badText;
      region.querySelector('[role="status"]')!.textContent = badText;
    });
    const result = await observeInventory(root, monday);
    expect(result.issues).toEqual([
      "table identity or value", "text identity, value or unit", "navigation readout", "mark accessible value or unit", "mark visible value", "metric extent or origin",
    ]);
    await info.attach("inventory-wrong-value", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  });
}
