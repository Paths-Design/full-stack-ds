import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

export async function verifyInstalledLitTabs({ repo, consumer, evidence, browser }) {
  const tools = createRequire(join(repo, "package.json"));
  const { build } = createRequire(tools.resolve("vite"))("esbuild");
  const bundle = await build({
    absWorkingDir: consumer,
    stdin: { contents: 'import "@fsds/lit";', resolveDir: consumer },
    bundle: true, write: false, metafile: true, conditions: ["browser"], logLevel: "silent",
  });
  const inputs = Object.keys(bundle.metafile.inputs).map(file => resolve(consumer, file));
  assert.ok(inputs.some(file => file.startsWith(join(consumer, "node_modules/@fsds/lit/"))),
    "Tabs must be registered by the installed package");
  assert.ok(inputs.every(file => file.startsWith(join(consumer, "node_modules/")) || file.endsWith("<stdin>")),
    "bundle escaped the isolated installation");
  mkdirSync(evidence, { recursive: true });
  const page = await browser.newPage({ locale: "ar-EG" });
  const report = { browser: browser.browserType().name(), version: browser.version(), inputs, steps: [], errors: [], passed: false };
  page.on("pageerror", error => report.errors.push(error.message));
  try {
    await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body></body></html>');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate(() => {
      const root = document.createElement("fsds-tabs");
      window.changes = [];
      Object.assign(root, { idBase: "sections", defaultValue: "a", onValueChange: value => window.changes.push(value) });
      const list = document.createElement("fsds-tabs-list");
      list.setAttribute("aria-label", "الأقسام");
      root.append(list);
      for (const [value, title] of [["a", "البداية"], ["b", "معطل"], ["c", "الثالثة"]]) {
        const tab = document.createElement("fsds-tabs-tab");
        Object.assign(tab, { value, disabled: value === "b", textContent: title });
        const panel = document.createElement("fsds-tabs-panel");
        Object.assign(panel, { value, textContent: "محتوى " + title });
        list.append(tab);
        root.append(panel);
      }
      document.body.append(root);
    });
    const root = page.locator("fsds-tabs");
    const list = page.getByRole("tablist", { name: "الأقسام", exact: true });
    const tabs = list.getByRole("tab");
    const capture = async stage => {
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const state = await list.evaluate(el => ({
        orientation: el.getAttribute("aria-orientation"),
        changes: [...window.changes],
        tabs: Array.from(el.querySelectorAll('[role="tab"]'), tab => {
          const panel = document.getElementById(tab.getAttribute("aria-controls"));
          const { x, y, width, height } = tab.getBoundingClientRect();
          return {
            value: tab.value, selected: tab.getAttribute("aria-selected"), disabled: tab.getAttribute("aria-disabled"),
            focused: document.activeElement === tab, index: tab.tabIndex, x, y, width, height,
            linked: panel?.getAttribute("aria-labelledby") === tab.id && panel?.getAttribute("role") === "tabpanel",
            panelVisible: !!panel?.getClientRects().length && !!panel?.shadowRoot.querySelector("slot"),
            slotted: !!panel?.shadowRoot.querySelector("slot"),
            panelHidden: panel?.hidden,
            panelFocusable: !!panel?.getClientRects().length && panel?.tabIndex === 0,
          };
        }),
      }));
      report.steps.push({ stage, ...state });
      await page.screenshot({ path: join(evidence, stage + ".png") });
      return state;
    };
    await list.waitFor({ state: "attached", timeout: 5000 });
    await capture("initial");
    await tabs.nth(0).focus();
    await page.keyboard.press("End");
    await capture("automatic");
    await root.evaluate(el => { el.orientation = "vertical"; el.activationMode = "manual"; });
    await capture("vertical");
    await page.keyboard.press("ArrowUp");
    await capture("manual-focus");
    const focusState = () => list.evaluate(el => ({
      active: document.activeElement.id,
      stops: [...el.querySelectorAll('[role="tab"]')].filter(t => t.tabIndex === 0).map(t => t.value),
      selected: [...el.querySelectorAll('[aria-selected="true"]')].map(t => t.value),
      changes: [...window.changes],
    }));
    await page.keyboard.press("Tab");
    report.manualExit = await focusState();
    await page.screenshot({ path: join(evidence, "manual-tab.png") });
    assert.deepEqual(report.manualExit, { active: "sections-panel-c", stops: ["c"], selected: ["c"], changes: ["c"] });
    await tabs.nth(2).focus();
    await tabs.nth(2).evaluate(el => { el.disabled = true; return el.updateComplete; });
    await page.keyboard.press("ArrowUp");
    report.disabledActive = await focusState();
    assert.deepEqual(report.disabledActive, { active: "sections-tab-a", stops: ["a"], selected: ["c"], changes: ["c"] });
    await tabs.nth(2).evaluate(el => { el.disabled = false; return el.updateComplete; });
    await page.keyboard.press("Enter");
    await capture("enter");
    await page.keyboard.press("ArrowDown");
    await capture("skip-disabled");
    await page.keyboard.press("Space");
    await capture("space");
    // The selected third panel is preceded by two inactive custom-element hosts.
    await page.keyboard.press("Tab");
    report.focusAfterTab = await page.evaluate(() => document.activeElement?.id);
    await root.evaluate(el => { el.orientation = "horizontal"; el.activationMode = "automatic"; el.unmountInactive = false; });
    await tabs.nth(0).click();
    await capture("pointer");
    assert.deepEqual(report.errors, []);
    assert.equal(report.focusAfterTab, "sections-panel-c");
    const expected = [
      ["a", null, []], ["c", "c", ["c"]], ["c", "c", ["c"]], ["c", "a", ["c"]],
      ["a", "a", ["c", "a"]], ["a", "c", ["c", "a"]], ["c", "c", ["c", "a", "c"]],
      ["a", "a", ["c", "a", "c", "a"]],
    ];
    for (const [i, state] of report.steps.entries()) {
      const [selected, focused, changes] = expected[i];
      const vertical = i >= 2 && i <= 6;
      const [a, b, c] = state.tabs;
      assert.equal(state.orientation, vertical ? "vertical" : "horizontal", state.stage);
      assert.deepEqual(state.tabs.map(tab => tab.value), ["a", "b", "c"]);
      assert.equal(b.disabled, "true");
      assert.ok(state.tabs.every(t => t.width > 0 && t.height > 0 && t.linked), state.stage);
      assert.ok(vertical ? (a.y + a.height <= b.y + 1 && b.y + b.height <= c.y + 1)
        : Math.abs(a.y - c.y) < 1 && Math.abs(a.x - c.x) >= Math.min(a.width, c.width), state.stage + " geometry");
      assert.deepEqual(state.changes, changes, state.stage + " callbacks");
      for (const tab of state.tabs) {
        assert.equal(tab.selected, String(tab.value === selected), state.stage + " selection");
        assert.equal(tab.focused, tab.value === focused, state.stage + " focus");
        assert.equal(tab.index, tab.value === (focused ?? selected) ? 0 : -1, state.stage + " tab stop");
        assert.equal(tab.panelVisible, tab.value === selected, state.stage + " content");
        assert.equal(tab.slotted, i === 7 || tab.value === selected, state.stage + " slot presence");
        assert.equal(tab.panelHidden, tab.value !== selected, state.stage + " hidden hosts");
        assert.equal(tab.panelFocusable, tab.value === selected, state.stage + " panel focus");
      }
    }
    await page.locator("#sections-panel-a").focus();
    report.programmatic = { from: await page.evaluate(() => document.activeElement.id) };
    assert.equal(report.programmatic.from, "sections-panel-a");
    await list.evaluate(el => el.focus({ preventScroll: true }));
    report.programmatic.to = await page.evaluate(() => document.activeElement.id);
    assert.equal(report.programmatic.to, "sections-tab-a");
    await tabs.nth(2).click();
    await page.waitForFunction(() => document.getElementById("sections-panel-a").hidden);
    const nested = await page.evaluate(async () => {
      const outer = document.querySelector("fsds-tabs");
      const inner = document.createElement("fsds-tabs");
      Object.assign(inner, { idBase: "inner", defaultValue: "first" });
      const list = document.createElement("fsds-tabs-list");
      list.setAttribute("aria-label", "تفاصيل");
      inner.append(list);
      for (const value of ["first", "second"]) {
        list.append(Object.assign(document.createElement("fsds-tabs-tab"), { value, textContent: value === "first" ? "الأول" : "الثاني" }));
        inner.append(Object.assign(document.createElement("fsds-tabs-panel"), { value, textContent: value }));
      }
      const panel = outer.querySelector("#sections-panel-a");
      if (!panel.hidden) throw Error("outer panel must start hidden");
      panel.append(inner);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      return [...list.children].map(tab => tab.tabIndex);
    });
    await tabs.nth(0).click();
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.locator("#sections-panel-a").focus();
    await page.keyboard.press("Tab");
    report.nested = { before: nested, ...await page.evaluate(() => ({
      entry: document.activeElement?.id,
      indices: [...document.querySelectorAll('#sections-panel-a [role="tab"]')].map(tab => tab.tabIndex),
      shown: !document.getElementById('sections-panel-a').hidden,
    })) };
    await page.screenshot({ path: join(evidence, "nested-entry.png") });
    assert.equal(report.nested.shown, true);
    assert.deepEqual(report.nested.indices, [0, -1]);
    assert.equal(report.nested.entry, "inner-tab-first");
    assert.deepEqual(report.errors, []);
    report.passed = true;
  } finally {
    writeFileSync(join(evidence, "tabs.json"), JSON.stringify(report, null, 2));
    writeFileSync(join(evidence, "tabs.html"), await page.content());
    await page.close();
  }
}
