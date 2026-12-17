import { expect, test } from "@playwright/test";

for (const framework of ["react", "vue", "svelte", "angular", "lit"]) {
  test(`${framework} input retains focus while navigating and activating Command options`, async ({ page }, info) => {
    await page.goto(`/preview/${framework}/Command`, { waitUntil: "domcontentloaded" });
    await page.locator("body[data-fsds-ready]").waitFor();
    await page.locator(".command").first().waitFor({ state: "attached" });
    await page.evaluate(() => window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", props: { open: true, onOpenChange: (value: boolean) => { document.body.dataset.openRequest = String(value); }, label: "أوامر", searchLabel: "بحث", placeholder: "بحث", emptyMessage: "فارغ" } } })));
    const input = page.getByRole("combobox");
    await input.waitFor();
    await expect(page.locator(".command__empty")).toHaveCount(0);
    const list = page.getByRole("listbox");
    await list.evaluate(el => {
      el.insertAdjacentHTML("afterbegin", '<div class="command__item" role="option">ألف</div><div class="command__item" role="option" aria-disabled="true">معطل</div><div class="command__item" role="option">باء</div>');
      el.querySelectorAll(".command__item").forEach(item => item.addEventListener("click", () => document.body.setAttribute("data-command-activated", item.textContent ?? "")));
    });
    await input.focus();
    await input.press("ArrowDown");
    const options = list.getByRole("option");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(0).getAttribute("id") ?? "missing");
    await expect(input).toBeFocused();
    await input.press("ArrowDown");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(2).getAttribute("id") ?? "missing");
    await input.press("ArrowDown");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(0).getAttribute("id") ?? "missing");
    await input.press("End");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(2).getAttribute("id") ?? "missing");
    await page.screenshot({ path: info.outputPath(framework + "-command.png") });
    await input.press("Home");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(0).getAttribute("id") ?? "missing");
    await input.press("Enter");
    await expect(page.locator("body")).toHaveAttribute("data-command-activated", "ألف");
    await options.first().evaluate(el => el.setAttribute("aria-disabled", "true"));
    await expect(input).not.toHaveAttribute("aria-activedescendant");
    await input.press("ArrowDown");
    await expect(input).toHaveAttribute("aria-activedescendant", await options.nth(2).getAttribute("id") ?? "missing");
    await options.evaluateAll(items => items.forEach(item => item.remove()));
    await expect(input).not.toHaveAttribute("aria-activedescendant");
    await input.press("ArrowUp");
    await expect(input).not.toHaveAttribute("aria-activedescendant");
    await expect(input).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", props: { open: true, noResults: true, onOpenChange: (value: boolean) => { document.body.dataset.openRequest = String(value); }, label: "أوامر", searchLabel: "بحث", placeholder: "بحث", emptyMessage: "فارغ" } } })));
    await expect(page.locator(".command__empty")).toHaveText("فارغ");
    await input.press("Escape");
    await expect(page.locator("body")).toHaveAttribute("data-open-request", "false");
  });
}

test("Lit navigates real slotted CommandItem elements across shadow roots", async ({ page }, info) => {
  await page.goto("/preview/lit/Command", { waitUntil: "domcontentloaded" });
  await page.locator("body[data-fsds-ready]").waitFor();
  await page.locator(".command").first().waitFor({ state: "attached" });
  await page.evaluate(async () => {
    window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", props: { open: true, label: "أوامر", searchLabel: "بحث", placeholder: "", emptyMessage: "" } } }));
    await customElements.whenDefined("fsds-command-item");
  });
  const input = page.getByRole("combobox");
  await input.waitFor();
  await page.getByRole("listbox").evaluate(el => {
    const host = (el.getRootNode() as ShadowRoot).host;
    el.innerHTML = '<slot name="items"></slot>';
    for (const [text, disabled] of [["ألف", false], ["معطل", true], ["باء", false]] as const) {
      const item = document.createElement("fsds-command-item");
      item.slot = "items"; item.textContent = text;
      if (disabled) item.setAttribute("aria-disabled", "true");
      item.addEventListener("click", () => document.body.setAttribute("data-command-activated", text));
      host.append(item);
    }
  });
  const options = page.getByRole("option");
  await expect(options).toHaveCount(3);
  await input.focus();
  await input.press("ArrowDown");
  const active = () => input.evaluate(el => (el as HTMLInputElement & { ariaActiveDescendantElement: Element | null }).ariaActiveDescendantElement?.id ?? el.getAttribute("aria-activedescendant"));
  expect(await active()).toBe(await options.nth(0).getAttribute("id"));
  await input.press("ArrowDown");
  expect(await active()).toBe(await options.nth(2).getAttribute("id"));
  await expect(input).toBeFocused();
  await input.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-command-activated", "باء");
  const cdp = await page.context().newCDPSession(page);
  const ax = await cdp.send("Accessibility.getFullAXTree");
  const relation = ax.nodes.find(node => node.role?.value === "combobox")?.properties?.find(prop => prop.name === "activedescendant");
  expect(relation?.value.relatedNodes).toHaveLength(1);
  const target = ax.nodes.find(node => node.backendDOMNodeId === relation?.value.relatedNodes?.[0].backendDOMNodeId);
  expect(target?.role?.value).toBe("option");
  console.log("Lit active descendant accessibility", JSON.stringify(ax.nodes.filter(node => node.role?.value === "combobox").map(node => node.properties?.filter(prop => prop.name === "activedescendant"))));
  await page.screenshot({ path: info.outputPath("lit-slotted-command.png") });
  await options.nth(2).evaluate(el => el.setAttribute("aria-disabled", "true"));
  await expect.poll(active).toBeNull();
  const after = await cdp.send("Accessibility.getFullAXTree");
  const combo = after.nodes.find(node => node.role?.value === "combobox");
  expect(combo).toBeDefined();
  expect(combo?.properties?.find(prop => prop.name === "activedescendant")?.value.relatedNodes ?? []).toHaveLength(0);
});
