export async function exerciseControls(page, expect) {
  const toggle = page.getByRole("switch", { name: "Receive updates" });
  await expect(toggle).not.toBeChecked();
  await toggle.press("Space");
  await expect(toggle).toBeChecked();
  await expect(page.locator("#packed-state")).toHaveText("on");
  await toggle.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect(page.locator("#packed-state")).toHaveText("off");
  const field = page.getByRole("textbox", { name: "Release title" });
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("Public preview");
  await expect(field).toHaveValue("Public preview");
  await expect(page.locator("#packed-title")).toHaveText("Public preview");
  const first = page.getByRole("tab", { name: "Overview", exact: true });
  const second = page.getByRole("tab", { name: "Updates", exact: true });
  await expect(first).toHaveAttribute("aria-selected", "true");
  await first.press("ArrowRight");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").filter({ hasText: "Release details" })).toBeVisible();
  const trigger = page.locator("#open-release");
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Release preview" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate(node => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    for (; active; active = active.parentNode || active.host) if (active === node) return true;
    return false;
  })).toBe(true);
  const inside = page.getByRole("button", { name: "Inside", exact: true });
  await inside.focus();
  const close = page.getByRole("button", { name: "Close dialog", exact: true });
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(inside).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
}

