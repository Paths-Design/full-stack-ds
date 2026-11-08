import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const LABEL = "التنقل 日本語";
const ITEMS = ["الأول", "日本語"];
export const navListData = `
const navListLabel = ${JSON.stringify(LABEL)};
const navListItems = ${JSON.stringify(ITEMS)};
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
      React.createElement("li", { key: index }, React.createElement("a", { id: "navlist-link-" + index, href: "#navlist-destination-" + index, "aria-current": index === 1 ? "page" : undefined }, label)))),
    React.createElement("button", { id: "after-navlist" }, "After navigation"));
}
`;
export const navListVue = `
const NavListConsumer = { setup() {
  const orientation = ref<NavListOrientation>();
  return () => h("section", { id: "navlist-consumer", dir: "rtl", lang: "ar", style: "width:240px" }, [
    ...navListModes.map(mode => h("button", { key: mode.key, id: "navlist-" + mode.key, onClick: () => { orientation.value = mode.value; } }, mode.label)),
    h("button", { id: "before-navlist" }, "Before navigation"),
    h(NavList, { orientation: orientation.value, ariaLabel: navListLabel }, { default: () => navListItems.map((label, index) =>
      h("li", { key: index }, [h("a", { id: "navlist-link-" + index, href: "#navlist-destination-" + index, "aria-current": index === 1 ? "page" : undefined }, label)])) }),
    h("button", { id: "after-navlist" }, "After navigation"),
  ]);
} };
`;
export const navListSvelteState = `let navListOrientation = $state<NavListOrientation>();`;
export const navListSvelteTemplate = `
<section id="navlist-consumer" dir="rtl" lang="ar" style="width:240px">
  {#each navListModes as mode (mode.key)}<button id={"navlist-" + mode.key} onclick={() => { navListOrientation = mode.value; }}>{mode.label}</button>{/each}
  <button id="before-navlist">Before navigation</button>
  <NavList orientation={navListOrientation} ariaLabel={navListLabel}>
    {#each navListItems as label, index (index)}<li><a id={"navlist-link-" + index} href={"#navlist-destination-" + index} aria-current={index === 1 ? "page" : undefined}>{label}</a></li>{/each}
  </NavList>
  <button id="after-navlist">After navigation</button>
</section>
`;
export const navListAngularFields = `
readonly navListLabel = navListLabel;
readonly navListItems = navListItems;
readonly navListModes = navListModes;
readonly navListOrientation = signal<NavListOrientation | undefined>(undefined);
`;
export const navListAngularTemplate = `
<section id="navlist-consumer" dir="rtl" lang="ar" style="width:240px">
  @for (mode of navListModes; track mode.key) { <button [id]="'navlist-' + mode.key" (click)="navListOrientation.set(mode.value)">{{ mode.label }}</button> }
  <button id="before-navlist">Before navigation</button>
  <fsds-nav-list [orientation]="navListOrientation()" [ariaLabel]="navListLabel">
    @for (label of navListItems; track $index) { <li><a [id]="'navlist-link-' + $index" [href]="'#navlist-destination-' + $index" [attr.aria-current]="$index === 1 ? 'page' : null">{{ label }}</a></li> }
  </fsds-nav-list>
  <button id="after-navlist">After navigation</button>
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
  const item = document.createElement("li"), anchor = document.createElement("a");
  Object.assign(anchor, { id: "navlist-link-" + index, href: "#navlist-destination-" + index, textContent: label });
  if (index === 1) anchor.setAttribute("aria-current", "page");
  item.append(anchor); navList.append(item);
});
navListConsumer.append(beforeNavList, navList, afterNavList);
document.getElementById("app")!.append(navListConsumer);
`;

export async function verifyNavList({ page, framework, evidence, expect, observation }) {
  const viewport = page.locator("#navlist-consumer");
  const list = viewport.locator(".nav-list__list");
  const first = await viewport.locator("#navlist-link-0").elementHandle();
  assert.ok(first, framework + ": mounted first navigation link");
  const stages = [];
  observation.navList = { stages, limits: "Container orientation with authored native li children; exported item-host styles, current-page styling, wrapping, native pixels and AT speech remain outside this witness." };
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
          const item = el.parentElement, bounds = item.getBoundingClientRect();
          return { text: el.textContent.trim(), current: el.getAttribute("aria-current"), tag: item.tagName, top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height };
        })),
        sameFirstNode: await viewport.locator("#navlist-link-0").evaluate((el, previous) => el === previous, first),
      };
      stages.push(facts);
      assert.equal(facts.viewport.direction, "rtl");
      assert.equal(facts.viewport.language, "ar");
      assert.ok(Math.abs(facts.viewport.width - 240) <= 1);
      assert.equal(facts.list.tag, "UL");
      assert.deepEqual(facts.items.map(item => item.text), ITEMS);
      assert.ok(facts.items.every(item => item.tag === "LI" && item.width > 0 && item.height > 0));
      assert.equal(facts.items[1].current, "page");
      assert.equal(facts.sameFirstNode, true, framework + ": orientation updates preserve the mounted link");
      if (direction === "row") {
        assert.ok(Math.abs(facts.items[0].top - facts.items[1].top) <= 1, framework + ": row items share a baseline band");
        assert.ok(facts.items[0].left > facts.items[1].left, framework + ": inherited RTL places first row item on the right");
      } else assert.ok(facts.items[0].top < facts.items[1].top, framework + ": column items occupy successive rows");
      await viewport.screenshot({ path: join(evidence, `packed-navlist-${framework}-${stage}-rtl-240.png`) });
    };
    await expect(viewport.getByRole("navigation", { name: LABEL })).toBeVisible();
    await capture("default", "column");
    await page.locator("#navlist-horizontal").click();
    await capture("horizontal", "row");
    await page.locator("#before-navlist").focus();
    await page.keyboard.press("Tab");
    await expect(page.locator("#navlist-link-0")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#navlist-link-1")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#after-navlist")).toBeFocused();
    const ax = await cdp.send("Accessibility.getFullAXTree");
    assert.ok(ax.nodes.some(node => !node.ignored && node.role?.value === "navigation" && node.name?.value === LABEL));
    await page.locator("#navlist-vertical").click();
    await capture("vertical", "column");
    await page.locator("#navlist-horizontal").click();
    await capture("horizontal-again", "row");
    await page.locator("#navlist-default").click();
    await capture("omitted-again", "column");
    writeFileSync(join(evidence, `browser-navlist-${framework}-AX.json`), JSON.stringify(ax, null, 2));
  } finally {
    await cdp.detach();
    await first.dispose();
    writeFileSync(join(evidence, `browser-navlist-${framework}.json`), JSON.stringify(observation.navList, null, 2));
  }
}
