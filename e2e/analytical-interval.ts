import { expect, test } from "@playwright/test";
import { observe } from "./analytical-observer";
import { readFileSync } from "node:fs";

const expected: {
  rows: [string, string, number, number, number, number, number][];
  originalClose: number[];
  swapWithinMargins: number[];
} = JSON.parse(readFileSync(new URL("../scripts/analytical-inventory/composite-discovery/interval.json", import.meta.url), "utf8"));

export function testIntervalComparison() {
  test("interval comparison preserves joint assignments across equal margins and clears stale output", async ({ page }, info) => {
    const root = page.locator("[data-composite-preview]");
    const states = [];
    for (const [name, status, metric, closes] of [
      ["Period comparison", "selected", "selected", expected.originalClose],
      ["Reassigned closes", "selected", "selected", expected.swapWithinMargins],
      ["Different upper limits", "selected", "unproven", expected.originalClose],
      ["Missing upper limit", "unproven"],
      ["Outside interval", "refused"],
      ["Different population", "refused"],
      ["Interrupted periods", "incomplete"],
      ["Period comparison", "selected", "selected", expected.originalClose],
    ] as const) {
      await root.getByRole("button", { name, exact: true }).press("Enter");
      await expect(root.locator("[data-disposition]")).toHaveText(new RegExp("^" + status + "(:|$)"));
      const count = await root.locator("[data-mark-row]").count();
      expect(count).toBe(metric === "selected" ? expected.rows.length : 0);
      if (metric !== "selected") await expect(root.locator("[data-scale], [data-range-group], [data-panel]")).toHaveCount(0);
      const actual = await root.locator("[data-disposition]").textContent();
      if (!closes) {
        await expect(root.locator("[data-standing], [data-readback], [data-bindings], [data-scale], [data-panel], [data-metric-disposition]")).toHaveCount(0);
        states.push({ name, actual, count });
        continue;
      }
      const standing = await root.locator("[data-metric-disposition]").textContent();
      expect(standing).toMatch(new RegExp("^Metric: " + metric + "(:|$)"));
      const observed = await observe(page, metric === "selected");
      states.push({ name, actual, standing, count, observed });
      expect(observed.issues).toEqual([]);
      expect(observed.bindings.map(b => b.field)).toEqual(["open", "close"]);
      expect(observed.panels).toEqual(metric === "selected" ? ["q1", "q2"].map(value => ({ partition: "period", value })) : []);
      const datasets = observed.bindings.map(b => b.dataset);
      expect(new Set(datasets).size).toBe(2);
      expect(observed.tables).toHaveLength(expected.rows.length * new Set(datasets).size);
      expected.rows.forEach(([symbol, period, open, , low, high], index) => {
        const key = [{ field: "symbol", value: symbol }, { field: "period", value: period }];
        observed.bindings.forEach(({ dataset, field }, i) => {
          const match = (item: { dataset: string; key: unknown }) =>
            item.dataset === dataset && JSON.stringify(item.key) === JSON.stringify(key);
          const rows = observed.tables.filter(match);
          expect(rows).toHaveLength(1);
          const value = i ? closes[index] : open;
          const upper = i && name === "Different upper limits" && index === 0 ? 9 : high;
          expect(rows[0].values).toMatchObject({ low, high: upper, [field]: value });
          if (metric === "selected") {
            const marks = observed.marks.filter(m => match(m) && m.field === field);
            expect(marks).toHaveLength(1);
            expect(marks[0].value).toBeCloseTo(Number(value), 4);
          }
        });
      });
    }
    await info.attach("interval-states", { body: JSON.stringify(states), contentType: "application/json" });
  });
}
