import { expect, test } from "@playwright/test";

for (const [tag, role] of [["input", "textbox"], ["checkbox", "checkbox"], ["switch", "switch"]] as const) {
  test(`Lit Field associates its slotted ${tag} and releases it on replacement`, async ({ page }) => {
    await page.goto("/preview/lit/Field");
    await page.locator("body[data-fsds-ready]").waitFor();
    await page.evaluate(async tag => {
      await import(/* @vite-ignore */ "/packages/ds-lit/src/index.ts" as string);
      const field = document.createElement("fsds-field");
      Object.assign(field, { name: "sample", id: "probe" });
      field.innerHTML = `<span slot="label">المدينة</span><fsds-${tag} slot="control"></fsds-${tag}><span slot="help">المساعدة</span><span slot="error">خطأ</span>`;
      document.body.append(field);
    }, tag);
    const field = page.locator("fsds-field#probe");
    const input = field.getByRole(role);
    // Element references reflect as empty ID strings. Inspect the browser's
    // accessibility tree for the exact native input, including after replacement.
    const session = await page.context().newCDPSession(page);
    async function ax(selector = "#probe [slot=control]") {
      const { result } = await session.send("Runtime.evaluate", {
        expression: `document.querySelector(${JSON.stringify(selector)})?.shadowRoot?.querySelector("input")`,
      });
      if (!result.objectId) return null;
      const { nodes } = await session.send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false });
      await session.send("Runtime.releaseObject", { objectId: result.objectId });
      const node = nodes[0];
      return { role: node?.role?.value, name: node?.name?.value, description: node?.description?.value ?? "" };
    }
    await expect.poll(() => ax()).toEqual({ role, name: "المدينة", description: "المساعدة" });
    await expect(input).toHaveAttribute("id", "probe");
    await expect(input).toHaveAttribute("name", "sample");
    await expect(input).not.toBeFocused();
    await field.locator('[slot="label"]').click();
    await expect(input).toBeFocused();
    if (tag !== "input") await expect(input).toBeChecked();
    await field.evaluate(el => Object.assign(el, { status: "invalid" }));
    await expect.poll(() => ax()).toMatchObject({ description: "خطأ" });
    await field.locator('[slot="error"]').evaluate(el => el.remove());
    await expect.poll(() => ax()).toMatchObject({ description: "" });
    await field.evaluate(el => Object.assign(el, { status: "valid" }));
    await expect.poll(() => ax()).toMatchObject({ description: "المساعدة" });
    await field.evaluate(el => {
      const current = el.querySelector('[slot="control"]')!;
      const replacement = current.cloneNode(false) as HTMLElement;
      current.id = "detached-control";
      document.body.append(current);
      el.append(replacement);
    });
    await expect.poll(() => ax("#detached-control")).toEqual({ role, name: "", description: "" });
    const oldInput = page.locator("#detached-control input");
    await expect(oldInput).toHaveCount(1);
    await expect(oldInput).not.toHaveAttribute("name", /.+/);
    await expect(oldInput).not.toHaveAttribute("id", /.+/);
    await expect.poll(() => ax()).toMatchObject({ name: "المدينة" });
    await expect(input).toHaveAttribute("name", "sample");
    await expect(input).toHaveAttribute("id", "probe");
    const control = field.locator('[slot="control"]');
    await control.evaluate(host => {
      document.body.insertAdjacentHTML("beforeend", '<span id="caller-label">Caller</span><span id="caller-hint">Hint</span>');
      host.setAttribute("aria-labelledby", "caller-label");
      host.setAttribute("aria-describedby", "caller-hint");
    });
    await expect.poll(() => ax()).toEqual({ role, name: "Caller", description: "Hint" });
    await control.evaluate(host => {
      host.removeAttribute("aria-labelledby");
      host.removeAttribute("aria-describedby");
    });
    await expect.poll(() => ax()).toEqual({ role, name: "المدينة", description: "المساعدة" });
    if (tag === "input") {
      await field.locator("fsds-input").evaluate(el => el.setAttribute("aria-label", "explicit"));
      await expect.poll(() => ax()).toMatchObject({ name: "explicit" });
      await field.locator("fsds-input").evaluate(el => el.removeAttribute("aria-label"));
      await expect.poll(() => ax()).toMatchObject({ name: "المدينة" });
    }
  });
}
