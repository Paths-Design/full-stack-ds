import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const names = ["Alert", "AlertNotice", "Chip"];
const tags = ["alert", "alert-notice", "chip"];
const initial = "إغلاق 日本語";
const translated = "閉じる";
const controls = '<button id="translate-dismiss">Translate</button><button id="toggle-dismiss">Toggle</button>';
const ids = tags.map(tag => "dismiss-" + tag);

// Keep the callback counter outside the component tree so a rerender or
// remount cannot hide a duplicate delivery.
export const dismissalData = `
const actionTitle = (text: string) => text === "${initial}" ? "تعديل" : "編集";
const dismissCount = (id: string) => () => {
  const out = document.getElementById(id + "-count")!;
  out.textContent = String(Number(out.textContent) + 1);
};
`;
const outputs = [...ids, "disabled-chip"].map(id => `<output id="${id}-count">0</output>`).join("");

export const dismissalReact = `
import { Alert, AlertNotice, Chip } from "@fsds/react";
function DismissalConsumer() {
  const [label, translate] = React.useState("${initial}");
  const [shown, toggle] = React.useState(true);
  return React.createElement("section", { id: "dismiss-consumer", lang: "ar", dir: "rtl" },
    React.createElement("button", { id: "translate-dismiss", onClick: () => translate("${translated}") }, "Translate"),
    React.createElement("button", { id: "toggle-dismiss", onClick: () => toggle(!shown) }, "Toggle"),
    ${names.map((name,i) => `React.createElement("div", {id: "${ids[i]}"}, React.createElement(${name}, { ${name === "Chip" ? "title: actionTitle(label), " : ""}dismissible: shown, dismissLabel: label, onDismiss: dismissCount("${ids[i]}") }, "موضوع")),`).join("\n    ")}
    React.createElement("div", {id: "disabled-chip"}, React.createElement(Chip, { disabled: true, dismissible: true, dismissLabel: "حذف", onDismiss: dismissCount("disabled-chip") }, "معطل")),
    ...["disabled-chip", ${ids.map(id => JSON.stringify(id)).join(", ")}].map(id => React.createElement("output", { key: id, id: id + "-count" }, "0")));
}
`;

export const dismissalVue = `
import { Alert, AlertNotice, Chip } from "@fsds/vue";
const DismissalConsumer = { setup() {
  const label = ref("${initial}"), shown = ref(true);
  return () => h("section", { id: "dismiss-consumer", dir: "rtl", lang: "ar" }, [
    h("button", {id: "translate-dismiss", onClick: () => { label.value = "${translated}"; }}, "Translate"),
    h("button", {id: "toggle-dismiss", onClick: () => { shown.value = !shown.value; }}, "Toggle"),
    ${names.map((name,i) => `h("div", {id: "${ids[i]}"}, [h(${name}, { ${name === "Chip" ? "title: actionTitle(label.value), " : ""}dismissible: shown.value, dismissLabel: label.value, onDismiss: dismissCount("${ids[i]}") }, { default: () => "موضوع" })]),`).join("\n    ")}
    h("div", {id: "disabled-chip"}, [h(Chip, { disabled: true, dismissible: true, dismissLabel: "حذف", onDismiss: dismissCount("disabled-chip") }, { default: () => "معطل" })]),
    ...["disabled-chip", ${ids.map(id => JSON.stringify(id)).join(", ")}].map(id => h("output", { id: id + "-count" }, "0")),
  ]);
} };
`;
export const dismissalSvelteState = `
import { Alert, AlertNotice, Chip } from "@fsds/svelte";
let dismissText = $state("${initial}"), showDismiss = $state(true);
`;
export const dismissalSvelte = `
<section id="dismiss-consumer" dir="rtl" lang="ar">
  <button id="translate-dismiss" onclick={() => { dismissText = "${translated}"; }}>Translate</button>
  <button id="toggle-dismiss" onclick={() => { showDismiss = !showDismiss; }}>Toggle</button>
  ${names.map((name,i) => `<div id="${ids[i]}"><${name}${name === "Chip" ? " title={actionTitle(dismissText)}" : ""} dismissible={showDismiss} dismissLabel={dismissText} onDismiss={dismissCount("${ids[i]}")}>موضوع</${name}></div>`).join("\n  ")}
  <div id="disabled-chip"><Chip disabled dismissible dismissLabel="حذف" onDismiss={dismissCount("disabled-chip")}>معطل</Chip></div>
  ${outputs}
</section>`;
export const dismissalAngularFields = `
readonly actionTitle = actionTitle;
readonly dismissCount = dismissCount;
readonly dismissText = signal("${initial}");
readonly showDismiss = signal(true);
`;
export const dismissalAngular = `
<section id="dismiss-consumer" dir="rtl" lang="ar">
  <button id="translate-dismiss" (click)="dismissText.set('${translated}')">Translate</button>
  <button id="toggle-dismiss" (click)="showDismiss.set(!showDismiss())">Toggle</button>
  ${tags.map((tag,i) => `<div id="${ids[i]}"><fsds-${tag}${tag === "chip" ? ' [title]="actionTitle(dismissText())"' : ""} [dismissible]="showDismiss()" [dismissLabel]="dismissText()" [onDismiss]="dismissCount('${ids[i]}')">موضوع</fsds-${tag}></div>`).join("\n  ")}
  <div id="disabled-chip"><fsds-chip [disabled]="true" [dismissible]="true" dismissLabel="حذف" [onDismiss]="dismissCount('disabled-chip')">معطل</fsds-chip></div>
  ${outputs}
</section>`;
export const dismissalLit = `
import { AlertElement, AlertNoticeElement } from "@fsds/lit";
const dismissArea = document.createElement("section");
dismissArea.id = "dismiss-consumer";
dismissArea.dir = "rtl";
dismissArea.lang = "ar";
dismissArea.innerHTML = '${controls}${outputs}';
const notices = [new AlertElement(), new AlertNoticeElement(), new ChipElement()];
notices.forEach((notice, index) => {
  const holder = document.createElement("div");
  holder.id = ${JSON.stringify(ids)}[index];
  notice.textContent = "موضوع";
  notice.dismissible = true;
  notice.dismissLabel = "${initial}";
  if (notice instanceof ChipElement) notice.title = actionTitle(notice.dismissLabel);
  notice.onDismiss = dismissCount(holder.id);
  holder.append(notice);
  dismissArea.append(holder);
});
const disabledChip = new ChipElement();
disabledChip.id = "disabled-chip";
disabledChip.textContent = "معطل";
disabledChip.dismissible = true;
disabledChip.disabled = true;
disabledChip.dismissLabel = "حذف";
disabledChip.onDismiss = dismissCount("disabled-chip");
dismissArea.append(disabledChip);
dismissArea.querySelector("#translate-dismiss")!.addEventListener("click", () => notices.forEach(n => {
  n.dismissLabel = "${translated}";
  if (n instanceof ChipElement) n.title = actionTitle(n.dismissLabel);
}));
dismissArea.querySelector("#toggle-dismiss")!.addEventListener("click", () => notices.forEach(n => { n.dismissible = !n.dismissible; }));
document.body.append(dismissArea);
`;

export async function verifyDismissal({ page, framework, evidence, expect, observation }) {
  const area = page.locator("#dismiss-consumer");
  const facts = observation.dismissal = { controls: [], rawMarkup: [] };
  const button = (id, name) => area.locator("#" + id).getByRole("button", { name, exact: true });
  const count = id => area.locator("#" + id + "-count");
  await page.mouse.move(0, 0);
  for (const id of ids) {
    const target = button(id, initial);
    await expect(target).toBeVisible();
    await expect(target).toHaveAttribute("type", "button");
    if (id === "dismiss-alert") {
      await expect(target).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
    const bounds = await target.boundingBox();
    assert.ok(bounds && bounds.width >= 24 && bounds.height >= 24, framework + ": usable dismissal target for " + id + " " + JSON.stringify(bounds));
    const visibleText = await target.evaluate(el => {
      const host = el.getRootNode().host;
      return (host?.localName === "fsds-button" ? host : el).textContent.trim();
    });
    assert.equal(visibleText, id === "dismiss-alert-notice" ? initial : "×");
    assert.equal(await target.evaluate(el => el.localName), "button");
    if (framework === "lit") {
      const duplicate = await target.evaluate(el => el.getRootNode().host?.hasAttribute("aria-label"));
      assert.equal(duplicate, false, id + ": generic host must not repeat the control name");
    }
    await target.focus();
    await expect(target).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(count(id)).toHaveText("1");
    await page.keyboard.press("Space");
    await expect(count(id)).toHaveText("2");
    facts.controls.push({ id, name: initial, keyboardActivations: 2, width: bounds.width, height: bounds.height });
  }
  await page.mouse.move(0, 0);
  const chipButtons = area.locator("#dismiss-chip").getByRole("button");
  await expect(chipButtons).toHaveCount(2);
  const primary = area.locator("#dismiss-chip").getByRole("button", { name: "موضوع", exact: true });
  const checkTitle = async (title, label) => {
    await expect(primary).toHaveAttribute("title", title);
    await expect(button("dismiss-chip", label)).not.toHaveAttribute("title", /.+/);
    return primary.getAttribute("title");
  };
  facts.actionTitles = [await checkTitle("تعديل", initial)];
  for (const control of await chipButtons.all()) {
    const bounds = await control.boundingBox();
    assert.ok(bounds && bounds.width >= 24 && bounds.height >= 24, framework + ": usable Chip action");
    await expect(control).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  const disabled = button("disabled-chip", "حذف");
  await expect(disabled).toBeDisabled();
  await disabled.evaluate(el => el.click());
  await expect(count("disabled-chip")).toHaveText("0");
  const cdp = await page.context().newCDPSession(page);
  try {
    const ax = await cdp.send("Accessibility.getFullAXTree");
    const localized = ax.nodes.filter(n => !n.ignored && n.role?.value === "button" && n.name?.value === initial);
    assert.equal(localized.length, ids.length, framework + ": accessible dismissal buttons");
    writeFileSync(join(evidence, "browser-dismissal-" + framework + "-AX.json"), JSON.stringify(ax, null, 2));
  } finally {
    await cdp.detach();
  }
  await area.locator("#translate-dismiss").click();
  facts.actionTitles.push(await checkTitle("編集", translated));
  for (const id of ids) {
    await button(id, translated).click();
    await expect(count(id)).toHaveText("3");
  }
  await area.locator("#toggle-dismiss").click();
  for (const id of ids) {
    await expect(area.locator("#" + id).getByRole("button")).toHaveCount(id === "dismiss-chip" ? 1 : 0);
  }
  await area.locator("#toggle-dismiss").click();
  for (const id of ids) {
    await expect(button(id, translated)).toBeVisible();
    await expect(count(id)).toHaveText("3");
  }
  if (framework === "lit") {
    for (const tag of tags) {
      const raw = await page.evaluate(async tag => {
        const host = document.createElement("fsds-" + tag);
        host.setAttribute("dismissible", "");
        host.textContent = "رسالة";
        document.body.append(host);
        const states = [];
        for (const text of [null, "  ", "إغلاق", null]) {
          if (text == null) host.removeAttribute("dismisslabel");
          else host.setAttribute("dismisslabel", text);
          await host.updateComplete;
          states.push(!!host.shadowRoot.querySelector('[class$="__dismiss"]'));
        }
        host.remove();
        return states;
      }, tag);
      assert.deepEqual(raw, [false, false, true, false], tag + ": missing, blank, supplied, removed");
      facts.rawMarkup.push({ tag, raw });
    }
  }
  await area.screenshot({ path: join(evidence, "packed-dismissal-" + framework + "-rtl.png") });
  writeFileSync(join(evidence, "browser-dismissal-" + framework + ".json"), JSON.stringify(facts, null, 2));
}

