import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const LABEL = "التنقل 日本語";
const ITEMS = ["الأول", "日本語"];
export const navListData = `
const navListLabel = ${JSON.stringify(LABEL)};
const navListItems = ${JSON.stringify(ITEMS)};
const navListNestedCases = [
  { id: "explicit", label: "Inner explicit", orientation: "vertical" },
  { id: "default", label: "Inner default", orientation: undefined },
] satisfies { id: string; label: string; orientation: NavListOrientation | undefined }[];
const navListModes = [
  { key: "horizontal", value: "horizontal", label: "Horizontal" },
  { key: "vertical", value: "vertical", label: "Vertical" },
  { key: "default", value: undefined, label: "Default" },
] satisfies { key: string; value: NavListOrientation | undefined; label: string }[];
`;

export const navListReact = `
function NavListConsumer() {
  const [orientation, setOrientation] = React.useState<NavListOrientation>();
  return React.createElement("section", { id: "navlist-consumer", dir: "rtl", lang: "ar", style: { width: "240px" } },
    ...navListModes.map(mode => React.createElement("button", { key: mode.key, id: "navlist-" + mode.key, onClick: () => setOrientation(mode.value) }, mode.label)),
    React.createElement("button", { id: "before-navlist" }, "Before navigation"),
    React.createElement(NavList, { orientation, ariaLabel: navListLabel }, navListItems.map((label, index) =>
      React.createElement(NavListItem, { key: index }, React.createElement("a", { id: "navlist-link-" + index, href: "#navlist-destination-" + index, "aria-current": index === 1 ? "page" : undefined }, label)))),
    React.createElement("button", { id: "after-navlist" }, "After navigation"));
}
function NavListNestedConsumer() {
  return React.createElement("section", { id: "navlist-nested-consumer", dir: "rtl", lang: "ar", style: { width: "240px" } },
    React.createElement(NavList, { orientation: "horizontal", ariaLabel: "Outer nested" }, navListNestedCases.map(probe =>
      React.createElement("li", { key: probe.id }, React.createElement(NavList, { orientation: probe.orientation, ariaLabel: probe.label },
        navListItems.map((label, index) => React.createElement("li", { key: index }, React.createElement("a", { id: "navlist-nested-" + probe.id + "-" + index, href: "#nested-" + probe.id + "-" + index }, label))))))));
}
`;
export const navListVue = `
const NavListConsumer = { setup() {
  const orientation = ref<NavListOrientation>();
  return () => h("section", { id: "navlist-consumer", dir: "rtl", lang: "ar", style: "width:240px" }, [
    ...navListModes.map(mode => h("button", { key: mode.key, id: "navlist-" + mode.key, onClick: () => { orientation.value = mode.value; } }, mode.label)),
    h("button", { id: "before-navlist" }, "Before navigation"),
    h(NavList, { orientation: orientation.value, ariaLabel: navListLabel }, { default: () => navListItems.map((label, index) =>
      h(NavListItem, { key: index }, { default: () => [h("a", { id: "navlist-link-" + index, href: "#navlist-destination-" + index, "aria-current": index === 1 ? "page" : undefined }, label)] })) }),
    h("button", { id: "after-navlist" }, "After navigation"),
  ]);
} };
const NavListNestedConsumer = { setup() {
  return () => h("section", { id: "navlist-nested-consumer", dir: "rtl", lang: "ar", style: "width:240px" }, [
    h(NavList, { orientation: "horizontal", ariaLabel: "Outer nested" }, { default: () => navListNestedCases.map(probe =>
      h("li", { key: probe.id }, [h(NavList, { orientation: probe.orientation, ariaLabel: probe.label }, { default: () => navListItems.map((label, index) =>
        h("li", { key: index }, [h("a", { id: "navlist-nested-" + probe.id + "-" + index, href: "#nested-" + probe.id + "-" + index }, label)])) })])) }),
  ]);
} };
`;
export const navListSvelteState = `let navListOrientation = $state<NavListOrientation>();`;
export const navListSvelteTemplate = `
<section id="navlist-consumer" dir="rtl" lang="ar" style="width:240px">
  {#each navListModes as mode (mode.key)}<button id={"navlist-" + mode.key} onclick={() => { navListOrientation = mode.value; }}>{mode.label}</button>{/each}
  <button id="before-navlist">Before navigation</button>
  <NavList orientation={navListOrientation} ariaLabel={navListLabel}>
    {#each navListItems as label, index (index)}<NavListItem><a id={"navlist-link-" + index} href={"#navlist-destination-" + index} aria-current={index === 1 ? "page" : undefined}>{label}</a></NavListItem>{/each}
  </NavList>
  <button id="after-navlist">After navigation</button>
</section>
<section id="navlist-nested-consumer" dir="rtl" lang="ar" style="width:240px">
  <NavList orientation="horizontal" ariaLabel="Outer nested">
    {#each navListNestedCases as probe (probe.id)}<li><NavList orientation={probe.orientation} ariaLabel={probe.label}>
      {#each navListItems as label, index (index)}<li><a id={"navlist-nested-" + probe.id + "-" + index} href={"#nested-" + probe.id + "-" + index}>{label}</a></li>{/each}
    </NavList></li>{/each}
  </NavList>
</section>
`;
export const navListAngularFields = `
readonly navListLabel = navListLabel;
readonly navListItems = navListItems;
readonly navListModes = navListModes;
readonly navListNestedCases = navListNestedCases;
readonly navListOrientation = signal<NavListOrientation | undefined>(undefined);
`;
export const navListAngularTemplate = `
<section id="navlist-consumer" dir="rtl" lang="ar" style="width:240px">
  @for (mode of navListModes; track mode.key) { <button [id]="'navlist-' + mode.key" (click)="navListOrientation.set(mode.value)">{{ mode.label }}</button> }
  <button id="before-navlist">Before navigation</button>
  <fsds-nav-list [orientation]="navListOrientation()" [ariaLabel]="navListLabel">
    @for (label of navListItems; track $index) { <fsds-nav-list-item><a [id]="'navlist-link-' + $index" [href]="'#navlist-destination-' + $index" [attr.aria-current]="$index === 1 ? 'page' : null">{{ label }}</a></fsds-nav-list-item> }
  </fsds-nav-list>
  <button id="after-navlist">After navigation</button>
</section>
<section id="navlist-nested-consumer" dir="rtl" lang="ar" style="width:240px">
  <fsds-nav-list orientation="horizontal" ariaLabel="Outer nested">
    @for (probe of navListNestedCases; track probe.id) { <li><fsds-nav-list [orientation]="probe.orientation" [ariaLabel]="probe.label">
      @for (label of navListItems; track $index) { <li fsdsNavListItem><a [id]="'navlist-nested-' + probe.id + '-' + $index" [href]="'#nested-' + probe.id + '-' + $index">{{ label }}</a></li> }
    </fsds-nav-list></li> }
  </fsds-nav-list>
</section>
`;
export const navListLit = `
const navListConsumer = document.createElement("section");
Object.assign(navListConsumer, { id: "navlist-consumer", dir: "rtl", lang: "ar" });
navListConsumer.style.width = "240px";
const navList = new NavListElement();
navList.ariaLabel = navListLabel;
for (const mode of navListModes) {
  const button = document.createElement("button");
  Object.assign(button, { id: "navlist-" + mode.key, textContent: mode.label, onclick: () => { navList.orientation = mode.value; } });
  navListConsumer.append(button);
}
const beforeNavList = document.createElement("button"), afterNavList = document.createElement("button");
Object.assign(beforeNavList, { id: "before-navlist", textContent: "Before navigation" });
Object.assign(afterNavList, { id: "after-navlist", textContent: "After navigation" });
navListItems.forEach((label, index) => {
  const item = new NavListItemElement(), anchor = document.createElement("a");
  Object.assign(anchor, { id: "navlist-link-" + index, href: "#navlist-destination-" + index, textContent: label });
  if (index === 1) anchor.setAttribute("aria-current", "page");
  item.append(anchor); navList.append(item);
});
navListConsumer.append(beforeNavList, navList, afterNavList);
document.getElementById("app")!.append(navListConsumer);
const navListNestedConsumer = document.createElement("section");
Object.assign(navListNestedConsumer, { id: "navlist-nested-consumer", dir: "rtl", lang: "ar" });
navListNestedConsumer.style.width = "240px";
const navListOuter = new NavListElement();
Object.assign(navListOuter, { orientation: "horizontal", ariaLabel: "Outer nested" });
for (const probe of navListNestedCases) {
  const outerItem = document.createElement("li"), inner = new NavListElement();
  Object.assign(inner, { orientation: probe.orientation, ariaLabel: probe.label });
  navListItems.forEach((label, index) => {
    const item = document.createElement("li"), anchor = document.createElement("a");
    Object.assign(anchor, { id: "navlist-nested-" + probe.id + "-" + index, href: "#nested-" + probe.id + "-" + index, textContent: label });
    item.append(anchor); inner.append(item);
  });
  outerItem.append(inner); navListOuter.append(outerItem);
}
navListNestedConsumer.append(navListOuter);
document.getElementById("app")!.append(navListNestedConsumer);
`;

export async function verifyNavList({ page, framework, evidence, expect, observation }) {
  const viewport = page.locator("#navlist-consumer");
  const list = viewport.locator(".nav-list__list");
  const first = await viewport.locator("#navlist-link-0").elementHandle();
  assert.ok(first, framework + ": mounted first navigation link");
  const stages = [];
  observation.navList = { stages, limits: "Exported items with native links and nested lists with authored li children. Native pixels and AT speech remain outside this witness." };
  const cdp = await page.context().newCDPSession(page);
  try {
    const capture = async (stage, direction) => {
      await expect(list).toHaveCSS("flex-direction", direction);
      await viewport.scrollIntoViewIfNeeded();
      const facts = {
        stage,
        viewport: await viewport.evaluate(el => ({ width: el.getBoundingClientRect().width, direction: getComputedStyle(el).direction, language: el.lang })),
        list: await list.evaluate(el => ({ tag: el.tagName, direction: getComputedStyle(el).flexDirection })),
        items: await viewport.locator("a[id^=navlist-link-]").evaluateAll(links => links.map(el => {
          // Inline text boxes move with font metrics across Arabic and Japanese.
          // Measure the projected layout item as well as the actual link.
          const item = el.assignedSlot?.parentElement ?? el.parentElement;
          const itemTop = item.getBoundingClientRect().top;
          const bounds = el.getBoundingClientRect();
          return { text: el.textContent.trim(), current: el.getAttribute("aria-current"), tag: item.tagName, itemTop, top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height };
        })),
        sameFirstNode: await viewport.locator("#navlist-link-0").evaluate((el, previous) => el === previous, first),
      };
      stages.push(facts);
      assert.equal(facts.viewport.direction, "rtl");
      assert.equal(facts.viewport.language, "ar");
      assert.ok(Math.abs(facts.viewport.width - 240) <= 1);
      assert.equal(facts.list.tag, "UL");
      assert.deepEqual(facts.items.map(item => item.text), ITEMS);
      assert.ok(facts.items.every(item => item.width > 0 && item.height > 0));
      assert.equal(facts.items[1].current, "page");
      assert.equal(facts.sameFirstNode, true, framework + ": orientation updates preserve the mounted link");
      if (direction === "row") {
        const [first, second] = facts.items;
        assert.ok(Math.abs(first.itemTop - second.itemTop) <= 1, framework + ": row item boxes align");
        assert.ok(Math.max(first.top, second.top) < Math.min(first.top + first.height, second.top + second.height), framework + ": visible links share a row");
        assert.ok(facts.items[0].left > facts.items[1].left, framework + ": inherited RTL places first row item on the right");
      } else assert.ok(facts.items[0].top < facts.items[1].top, framework + ": column items occupy successive rows");
      await viewport.screenshot({ path: join(evidence, `packed-navlist-${framework}-${stage}-rtl-240.png`) });
    };
    await expect(viewport.getByRole("navigation", { name: LABEL })).toBeVisible();
    await expect(viewport.getByRole("list")).toHaveCount(1);
    await expect(viewport.getByRole("listitem")).toHaveCount(ITEMS.length);
    if (framework === "angular") {
      // Both the element and native attribute forms must carry the role on
      // the direct list child, without an extra item inside the component.
      await expect(list.locator(":scope > fsds-nav-list-item.nav-list__item[role=listitem]")).toHaveCount(ITEMS.length);
      const nested = page.locator("#navlist-nested-consumer li.nav-list__item[role=listitem]");
      await expect(nested).toHaveCount(ITEMS.length * 2);
    }
    const links = viewport.getByRole("link");
    await expect(links).toHaveCount(ITEMS.length);
    await expect(links.nth(1)).toHaveAttribute("aria-current", "page");
    await expect(links.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(links.nth(1)).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await capture("default", "column");
    await page.locator("#navlist-horizontal").click();
    await capture("horizontal", "row");
    await page.locator("#before-navlist").focus();
    await page.keyboard.press("Tab");
    await expect(links.first()).toBeFocused();
    await expect(links.first()).toHaveCSS("outline-style", "solid");
    await expect(links.first()).toHaveCSS("outline-width", "2px");
    await page.keyboard.press("ArrowRight");
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#navlist-destination-0$/);
    await page.keyboard.press("Tab");
    await expect(page.locator("#navlist-link-1")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#after-navlist")).toBeFocused();
    const ax = await cdp.send("Accessibility.getFullAXTree");
    const landmark = ax.nodes.find(node => !node.ignored && node.role?.value === "navigation" && node.name?.value === LABEL);
    assert.ok(landmark, framework + ": named navigation landmark");
    const byId = new Map(ax.nodes.map(node => [node.nodeId, node]));
    function descendants(node, role) {
      return (node.childIds ?? []).flatMap(id => {
        const child = byId.get(id);
        return !child ? [] : !child.ignored && child.role?.value === role ? [child] : descendants(child, role);
      });
    }
    const lists = descendants(landmark, "list");
    assert.equal(lists.length, 1);
    const items = descendants(lists[0], "listitem");
    assert.equal(items.length, ITEMS.length);
    const names = items.map(item => descendants(item, "link").map(link => link.name?.value));
    assert.deepEqual(names, ITEMS.map(label => [label]));
    observation.navList.links = names;
    await page.locator("#navlist-vertical").click();
    await capture("vertical", "column");
    await page.locator("#navlist-horizontal").click();
    await capture("horizontal-again", "row");
    await page.locator("#navlist-default").click();
    await capture("omitted-again", "column");
    const nested = [];
    for (const [id, label] of [["explicit", "Inner explicit"], ["default", "Inner default"]]) {
      const nav = page.getByRole("navigation", { name: label, exact: true });
      const facts = {
        id,
        direction: await nav.locator(".nav-list__list").evaluate(el => getComputedStyle(el).flexDirection),
        itemTops: await page.locator(`#navlist-nested-consumer a[id^="navlist-nested-${id}-"]`).evaluateAll(links => links.map(el => el.parentElement.getBoundingClientRect().top)),
      };
      nested.push(facts);
    }
    observation.navList.nested = nested;
    await page.locator("#navlist-nested-consumer").screenshot({ path: join(evidence, `packed-navlist-${framework}-nested-rtl-240.png`) });
    for (const facts of nested) {
      assert.equal(facts.itemTops.length, ITEMS.length, framework + ": observe every projected nested item");
      assert.equal(facts.direction, "column", framework + ": outer horizontal orientation must not override inner " + facts.id);
      assert.ok(facts.itemTops[0] < facts.itemTops[1], framework + ": inner " + facts.id + " items stay vertically stacked");
    }
    if (framework === "lit") {
      const host = viewport.locator("fsds-nav-list");
      const nav = viewport.getByRole("navigation");
      const duplicate = ax.nodes.some(n => !n.ignored && n.role?.value === "generic" && n.name?.value === LABEL);
      assert.equal(duplicate, false, "the supplied property names just the navigation landmark");
      await host.evaluate(el => el.setAttribute("aria-label", "القائمة"));
      await expect(nav).toHaveAccessibleName("القائمة");
      await host.evaluate(el => { el.ariaLabel = "案内"; });
      await expect(nav).toHaveAccessibleName("案内");
      assert.equal(await host.getAttribute("aria-label"), null, "a property update clears the obsolete host label");
      await host.evaluate(el => { el.ariaLabel = null; });
      await expect(nav).toHaveAccessibleName("");
      await host.evaluate((el, name) => { el.ariaLabel = name; }, LABEL);
      await expect(nav).toHaveAccessibleName(LABEL);
    }
    writeFileSync(join(evidence, `browser-navlist-${framework}-AX.json`), JSON.stringify(ax, null, 2));
  } finally {
    await cdp.detach();
    await first.dispose();
    writeFileSync(join(evidence, `browser-navlist-${framework}.json`), JSON.stringify(observation.navList, null, 2));
  }
}
