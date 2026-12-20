import assert from "node:assert/strict";
import { visibleProjectedText } from "./overlays.mjs";

const element = (native, children, props = {}) => ({ native, props, children });
const item = (label, href) => element("li", [element("a", [label], { href })]);
const navigation = [item("الأقسام", "#example-destination"), item("الملف", "#label-target")];
const dismissal = (component, dismissLabel, text) => ({
  component, id: "remove-" + component, props: { dismissible: true, dismissLabel },
  children: [text], callbacks: ["onDismiss"], keys: ["dismissible", "dismissLabel"],
});
const textInput = (component, name, label, slots) => ({
  component, id: "edit-" + name,
  props: { name, defaultValue: "أول", required: true, ...(!slots && { ariaLabel: label }) },
  ...(slots && { slots: { label, description: "النص مطلوب" } }),
  callbacks: ["onChange"], keys: ["name", "defaultValue", "required", ...(!slots ? ["ariaLabel"] : [])],
});

export const samples = [
  dismissal("Alert", "إخفاء الخبر", "خبر عاجل"),
  dismissal("AlertNotice", "إخفاء الإشعار", "تم إرسال الطلب"),
  dismissal("Chip", "حذف الاختيار", "السفر"),
  textInput("Input", "query", "الاستعلام", false),
  textInput("TextField", "city", "المدينة", true),
  { component: "Checkbox", id: "terms-choice", props: { name: "terms", value: "agree", ariaLabel: "قبول الشروط" },
    callbacks: ["onChange"], keys: ["name", "value", "ariaLabel"] },
  { component: "Switch", id: "notice-choice", props: { name: "notice", value: "send" },
    children: ["الإرسال"], callbacks: ["onChange"], keys: ["name", "value"] },
  { component: "RadioGroup", id: "plan-choice",
    props: { name: "plan", ariaLabel: "الخطة", defaultValue: "basic", options: [
      { value: "basic", label: "أساسية" }, { value: "full", label: "كاملة" },
    ] }, callbacks: ["onChange"], keys: ["name", "ariaLabel", "defaultValue", "options"] },
  { component: "Calendar", id: "month-choice", props: {
    defaultMonth: [2031, 2, 7], locale: "ar-EG", ariaLabel: "التاريخ",
    previousMonthLabel: "الشهر السابق", nextMonthLabel: "الشهر التالي",
  }, callbacks: ["onMonthChange"], keys: ["defaultMonth", "previousMonthLabel", "nextMonthLabel", "locale"] },
  { component: "NavList", id: "nav-links", props: { ariaLabel: "قائمة الصفحات" }, children: navigation, keys: ["ariaLabel"] },
  { component: "Breadcrumbs", id: "nav-trail", props: { ariaLabel: "مسار الصفحات" }, children: navigation, keys: ["ariaLabel"] },
  { component: "Markdown", id: "markdown-content", props: { content: "## الرحلة\n\n**صيف**" }, keys: ["content"] },
  { component: "Postcard", id: "post-content", props: {
    postId: "entry-5", timestamp: "2031-03-07T13:14:15Z", author: { name: "عمر", handle: "@omar", avatar: "/portrait.png" },
    stats: { likes: 5, replies: 3, reposts: 2 }, postLabel: "بقلم {name}", likesLabel: "إعجابات {count}",
    repliesLabel: "ردود {count}", repostsLabel: "مشاركات {count}",
  }, children: ["يوم مشمس"], keys: ["timestamp", "author", "stats", "postLabel", "likesLabel", "repliesLabel", "repostsLabel"] },
  { component: "Table", id: "team-table", props: { ariaLabel: "الفرق", contentLabel: "بيانات الفرق" },
    children: [
      element("thead", [element("tr", [element("th", ["الفريق"], {scope: "col"})])]),
      element("tbody", [element("tr", [element("td", ["الشمال"])])]),
    ], keys: ["ariaLabel", "contentLabel"] },
];

// Values here are independent of the measured DOM and event log.
export function expectedOutcome(component) {
  switch (component) {
    case "Alert":
    case "AlertNotice":
    case "Chip":
      return { text: true, dismiss: 1, alerts: component === "Chip" ? 0 : 1, callbacks: ["dismiss"],
        dismissLabel: { Alert: "إخفاء الخبر", AlertNotice: "إخفاء الإشعار", Chip: "حذف الاختيار" }[component] };
    case "Input":
    case "TextField":
      return { name: component === "Input" ? "query" : "city", value: ["أول", "لاحق"], required: true,
        callbacks: ["لاحق"], named: 1 };
    case "Checkbox":
    case "Switch":
      return { name: component === "Switch" ? "notice" : "terms", value: component === "Switch" ? "send" : "agree",
        checked: [false, true, false], callbacks: [true, false], named: 1 };
    case "RadioGroup":
      return { group: 1, names: ["plan", "plan"], options: ["أساسية", "كاملة"],
        checked: [["basic"], ["full"]], callbacks: ["full"] };
    case "Calendar":
      return { captions: [2, 3, 2].map(month =>
        new Intl.DateTimeFormat("ar-EG", {month: "long", year: "numeric"}).format(new Date(2031, month, 7))),
        callbacks: [[2031, 3], [2031, 2]] };
    case "NavList":
    case "Breadcrumbs":
      return { list: component === "Breadcrumbs" ? "OL" : "UL", items: 2,
        ownership: [["listitem", "link", "الأقسام"], ["listitem", "link", "الملف"]],
        links: [["الأقسام", "#example-destination"], ["الملف", "#label-target"]], focused: true };
    case "Table":
      return { region: 1, table: 1, header: "الفريق", cells: ["الشمال"], rows: 2 };
    case "Postcard":
      return { article: 1, handle: "@omar", text: true, time: "2031-03-07T13:14:15Z",
        stats: ["إعجابات 5", "ردود 3", "مشاركات 2"] };
    case "Markdown": return { headings: 1, strong: ["صيف"] };
    default: throw new Error("No public input oracle for " + component);
  }
}

export function assertSample(component, facts) {
  assert.equal(facts.probeError, undefined, component + " probe failed");
  assert.deepEqual(facts.errors, [], component + " runtime errors");
  assert.deepEqual(facts.outcome, expectedOutcome(component), component + " public result");
}

export async function measureSample(page, root, recipe) {
  const {component, props, children, slots} = recipe;
  const role = (type, name) => root.getByRole(type, {name, exact: true});
  const texts = locator => locator.evaluateAll(nodes => nodes.map(n => n.textContent.trim()));
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const log = async () => {
    await settle();
    return page.evaluate(c => structuredClone(window.__controlTraces[c].values), component);
  };
  switch (component) {
    case "Chip":
    case "Alert":
    case "AlertNotice": {
      const button = role("button", props.dismissLabel);
      const text = await visibleProjectedText(root, children[0], true);
      const alerts = await root.getByRole("alert").count();
      const dismiss = await button.count();
      const dismissLabel = await button.getAttribute("aria-label");
      await button.click();
      return {text, alerts, dismiss, dismissLabel, callbacks: await log()};
    }
    case "Input":
    case "TextField": {
      const input = role("textbox", props.ariaLabel ?? slots.label);
      const value = [await input.inputValue()];
      await input.fill("لاحق");
      const callbacks = await log();
      value.push(await input.inputValue());
      return {named: await input.count(), value, name: await input.getAttribute("name"),
        required: await input.evaluate(el => el.required), callbacks};
    }
    case "Checkbox":
    case "Switch": {
      const input = role(component.toLowerCase(), props.ariaLabel ?? children[0]);
      const checked = [await input.isChecked()];
      await input.focus();
      for (let i = 0; i < 2; i++) {
        await page.keyboard.press("Space");
        await settle();
        checked.push(await input.isChecked());
      }
      return {named: await input.count(), name: await input.getAttribute("name"),
        value: await input.inputValue(), checked, callbacks: await log()};
    }
    case "RadioGroup": {
      const group = role("radiogroup", props.ariaLabel);
      const radios = group.getByRole("radio");
      const selected = () => radios.evaluateAll(nodes => nodes.filter(n => n.checked).map(n => n.value));
      const options = [];
      for (const item of props.options) {
        if (await role("radio", item.label).count() === 1) options.push(item.label);
      }
      const checked = [await selected()];
      await role("radio", "كاملة").focus();
      await page.keyboard.press("Space");
      const callbacks = await log();
      checked.push(await selected());
      return {group: await group.count(), names: await radios.evaluateAll(nodes => nodes.map(n => n.name)),
        options, checked, callbacks};
    }
    case "Calendar": {
      const caption = () => root.getByRole("grid").getAttribute("aria-label");
      const captions = [await caption()];
      for (const label of [props.nextMonthLabel, props.previousMonthLabel]) {
        await role("button", label).click();
        await settle();
        captions.push(await caption());
      }
      return {captions, callbacks: await log()};
    }
    case "NavList":
    case "Breadcrumbs": {
      const nav = role("navigation", props.ariaLabel);
      const list = await nav.getByRole("list").evaluate(el => el.tagName);
      // The composed accessibility tree includes slotted links whose DOM
      // parent is outside the native landmark's shadow tree.
      const session = await page.context().newCDPSession(page);
      let ownership;
      try {
        const {nodes} = await session.send("Accessibility.getFullAXTree");
        const byId = new Map(nodes.map(n => [n.nodeId, n]));
        const childrenOf = n => n.childIds.map(id => byId.get(id)).filter(n => !n.ignored);
        const matches = nodes.filter(n => !n.ignored && n.role.value === "navigation" && n.name?.value === props.ariaLabel);
        assert.equal(matches.length, 1, "unique named landmark");
        const lists = childrenOf(matches[0]).filter(n => n.role.value === "list");
        assert.equal(lists.length, 1, "one owned list");
        ownership = childrenOf(lists[0]).map(item => {
          const children = childrenOf(item);
          assert.equal(children.length, 1, "one link per item");
          return [item.role.value, children[0].role.value, children[0].name.value];
        });
      } finally {
        await session.detach();
      }
      const links = root.getByRole("link");
      const last = links.last();
      await last.focus();
      return {list, ownership, items: await root.getByRole("listitem").count(),
        links: await links.evaluateAll(nodes => nodes.map(el => [el.textContent.trim(), el.getAttribute("href")])),
        focused: await last.evaluate(el => el.getRootNode().activeElement === el)};
    }
    case "Table": {
      const region = role("region", props.contentLabel), table = region.getByRole("table", {name: props.ariaLabel, exact: true});
      return {region: await region.count(), table: await table.count(), header: (await table.getByRole("columnheader").innerText()).trim(),
        cells: await texts(table.getByRole("cell")), rows: await table.getByRole("row").count()};
    }
    case "Postcard": {
      const article = role("article", "بقلم عمر");
      return {article: await article.count(), handle: (await article.locator(".postcard__handle").innerText()).trim(),
        text: await visibleProjectedText(article, "يوم مشمس", true), time: await article.locator("time").getAttribute("datetime"),
        stats: await texts(article.locator(".postcard__stat"))};
    }
    case "Markdown":
      return {headings: await root.getByRole("heading", {name: "الرحلة", level: 2, exact: true}).count(),
        strong: await texts(root.locator("strong"))};
    default: throw new Error("No browser probe for " + component);
  }
}
