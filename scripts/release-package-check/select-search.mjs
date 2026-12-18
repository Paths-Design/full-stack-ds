import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const options = [{ value: "a", label: "Alpha العربية" }, { value: "b", label: "Beta 日本語" }, { value: "c", label: "Gamma français" }];
const labels = { triggerLabel: "選択 العربية", searchLabel: "検索 العربية", placeholder: "候補を選択" };
const cases = [{ id: "default", value: "b", position: "top" }, { id: "custom", value: "a", position: "bottom" }];
const props = entry => `options: selectSearchOptions, defaultValue: "${entry.value}", searchable: true, defaultOpen: false, position: "${entry.position}", ...selectSearchLabels${entry.id === "custom" ? ", filterFn: selectSearchFilter" : ""}`;

export const selectSearchData = `
const selectSearchOptions = ${JSON.stringify(options)};
const selectSearchLabels = ${JSON.stringify(labels)};
const selectSearchCalls: { value: string; term: string }[] = [];
Object.assign(window, { fsdsSelectSearchCalls: selectSearchCalls });
function selectSearchFilter(option: { value: string; label: string }, term: string): boolean {
  selectSearchCalls.push({ value: option.value, term });
  if (term === "秘密") return option.value === "b";
  return option.label.toLowerCase().includes(term.trim().toLowerCase());
}
`;

export const selectSearchReact = `
import { Select as SearchProbeSelect } from "@fsds/react";
function SelectSearchConsumer() {
  return React.createElement("section", { id: "select-search-consumer", lang: "ja", dir: "rtl" },
    ${cases.map(entry => `React.createElement("div", { id: "select-search-${entry.id}" }, React.createElement(SearchProbeSelect, { ${props(entry)} }))`).join(",\n    ")});
}
`;
export const selectSearchVue = `
import { Select as SearchProbeSelect } from "@fsds/vue";
const SelectSearchConsumer = { setup() {
  return () => h("section", { id: "select-search-consumer", lang: "ja", dir: "rtl" }, [
    ${cases.map(entry => `h("div", { id: "select-search-${entry.id}" }, [h(SearchProbeSelect, { ${props(entry)} })])`).join(",\n    ")}
  ]);
} };
`;
export const selectSearchSvelteState = `import { Select as SearchProbeSelect } from "@fsds/svelte";`;
export const selectSearchSvelte = `
<section id="select-search-consumer" lang="ja" dir="rtl">
  ${cases.map(entry => `<div id="select-search-${entry.id}"><SearchProbeSelect options={selectSearchOptions} defaultValue="${entry.value}" searchable={true} defaultOpen={false} position="${entry.position}" triggerLabel={selectSearchLabels.triggerLabel} searchLabel={selectSearchLabels.searchLabel} placeholder={selectSearchLabels.placeholder}${entry.id === "custom" ? " filterFn={selectSearchFilter}" : ""} /></div>`).join("\n  ")}
</section>`;
export const selectSearchAngularImport = `import { SelectComponent as SearchProbeSelectComponent } from "@fsds/angular";`;
export const selectSearchAngularFields = `
readonly selectSearchOptions = selectSearchOptions;
readonly selectSearchLabels = selectSearchLabels;
readonly selectSearchFilter = selectSearchFilter;
`;
export const selectSearchAngular = `
<section id="select-search-consumer" lang="ja" dir="rtl">
  ${cases.map(entry => `<div id="select-search-${entry.id}"><fsds-select [options]="selectSearchOptions" defaultValue="${entry.value}" [searchable]="true" [defaultOpen]="false" position="${entry.position}" [triggerLabel]="selectSearchLabels.triggerLabel" [searchLabel]="selectSearchLabels.searchLabel" [placeholder]="selectSearchLabels.placeholder"${entry.id === "custom" ? ' [filterFn]="selectSearchFilter"' : ""}></fsds-select></div>`).join("\n  ")}
</section>`;
export const selectSearchLit = `
import { SelectElement as SearchProbeSelectElement } from "@fsds/lit";
const searchArea = document.createElement("section");
searchArea.id = "select-search-consumer";
searchArea.lang = "ja";
searchArea.dir = "rtl";
${cases.map(entry => `{
  const holder = document.createElement("div");
  holder.id = "select-search-${entry.id}";
  const control = new SearchProbeSelectElement();
  Object.assign(control, { ${props(entry)} });
  holder.append(control);
  searchArea.append(holder);
}`).join("\n")}
document.body.append(searchArea);
`;

export async function verifySelectSearch({ page, framework, evidence, expect, observation }) {
  const area = page.locator("#select-search-consumer");
  const facts = observation.selectSearch = { cases: [] };
  const holder = id => area.locator("#select-search-" + id);
  const trigger = id => holder(id).getByRole("combobox", { name: labels.triggerLabel, exact: true });
  const input = id => holder(id).getByRole("textbox", { name: labels.searchLabel, exact: true });
  const choices = id => holder(id).getByRole("option");
  async function open(id) {
    if (await trigger(id).getAttribute("aria-expanded") !== "true") await trigger(id).click();
    await expect(input(id)).toBeVisible();
    await expect(trigger(id)).toHaveAttribute("aria-expanded", "true");
  }
  async function checkOptions(id, expected) {
    await expect(choices(id)).toHaveCount(expected.length);
    if (expected.length) await expect(choices(id)).toHaveText(expected);
  }
  // Stack two triggers with their popups facing away from one another. Opening
  // a list must not move its sibling between pointerdown and click.
  const triggerPositions = () => area.getByRole("combobox").evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().top + window.scrollY));
  const initialPositions = await triggerPositions();
  for (const entry of cases) await expect(trigger(entry.id)).toHaveAttribute("aria-expanded", "false");
  for (const entry of cases) {
    await open(entry.id);
    await expect(trigger(entry.id === "default" ? "custom" : "default")).toHaveAttribute("aria-expanded", "false");
    await expect.poll(triggerPositions).toEqual(initialPositions);
    const triggerBox = await trigger(entry.id).boundingBox();
    const panelBox = await holder(entry.id).getByRole("listbox").boundingBox();
    assert.ok(triggerBox && panelBox);
    if (entry.position === "top") assert.ok(panelBox.y + panelBox.height <= triggerBox.y + 1);
    else assert.ok(panelBox.y >= triggerBox.y + triggerBox.height - 1);
    await input(entry.id).fill("");
    await checkOptions(entry.id, options.map(option => option.label));
  }
  await open("default");
  await input("default").fill("aLpHa");
  await checkOptions("default", [options[0].label]);
  await expect(trigger("default")).toContainText(options[1].label);
  facts.cases.push({ id: "default", query: "aLpHa", options: await choices("default").allTextContents(), selectedLabel: await trigger("default").textContent() });
  await input("default").fill("not-present-不存在");
  await checkOptions("default", []);
  await input("default").fill("   ");
  await checkOptions("default", options.map(option => option.label));
  await input("default").fill("");
  await trigger("default").click();
  await expect(trigger("default")).toHaveAttribute("aria-expanded", "false");
  await expect(input("default")).toHaveCount(0);
  await open("default");
  await checkOptions("default", options.map(option => option.label));
  await expect(trigger("default")).toContainText(options[1].label);
  await trigger("default").click();

  await open("custom");
  await input("custom").fill("秘密");
  await checkOptions("custom", [options[1].label]);
  await expect(trigger("custom")).toContainText(options[0].label);
  const calls = await page.evaluate(() => Reflect.get(window, "fsdsSelectSearchCalls"));
  assert.ok(Array.isArray(calls), framework + ": filter callback evidence is available");
  const queryCalls = calls.filter(call => call.term === "秘密");
  assert.deepEqual([...new Set(queryCalls.map(call => call.value))].sort(), options.map(option => option.value).sort(), framework + ": custom callback receives every option and the current query");
  facts.cases.push({ id: "custom", query: "秘密", options: await choices("custom").allTextContents(), selectedLabel: await trigger("custom").textContent(), queryCalls });
  await input("custom").fill("   ");
  await checkOptions("custom", options.map(option => option.label));
  await input("custom").fill("");
  await trigger("custom").click();
  await expect(trigger("custom")).toHaveAttribute("aria-expanded", "false");
  await open("custom");
  await checkOptions("custom", options.map(option => option.label));
  await expect(trigger("custom")).toContainText(options[0].label);
  await trigger("custom").click();
  await expect(trigger("custom")).toHaveAttribute("aria-expanded", "false");
  writeFileSync(join(evidence, "browser-select-search-" + framework + ".json"), JSON.stringify(facts, null, 2));
}
