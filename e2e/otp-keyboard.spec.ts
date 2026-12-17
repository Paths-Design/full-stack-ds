import { expect, test } from "@playwright/test";
for (const framework of ["react", "vue", "svelte", "angular", "lit"]) {
  test(`${framework} segmented input advances and navigates`, async ({ page }, info) => {
    await page.goto(`/preview/${framework}/OTP`);
    await page.locator("body[data-fsds-ready]").waitFor();
    await page.evaluate(() => window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", props: { defaultValue: "", label: "رمز", fieldLabel: "رقم" } } })));
    const fields = page.locator("input");
    await expect(page.getByRole("group", { name: "رمز" })).toHaveCount(1);
    await expect(page.getByRole("textbox", { name: "رقم" })).toHaveCount(6);
    await fields.nth(0).fill("3");
    await expect(fields.nth(1)).toBeFocused();
    await fields.nth(1).fill("7");
    await expect(fields.nth(2)).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(fields.nth(1)).toBeFocused();
    await page.keyboard.press("Backspace");
    await expect(fields.nth(0)).toBeFocused();
    await expect(fields.nth(0)).toHaveValue("3");
    await expect(fields.nth(1)).toHaveValue("");
    await page.keyboard.press("ArrowLeft");
    await expect(fields.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(fields.nth(1)).toBeFocused();
    await page.screenshot({ path: info.outputPath(`${framework}-navigation.png`) });
  });
}
for (const framework of ["react", "vue", "svelte", "angular", "lit"]) {
  test(`${framework} segmented edits preserve holes and controlled refusal`, async ({ page }, info) => {
    await page.goto(`/preview/${framework}/OTP`);
    await page.locator("body[data-fsds-ready]").waitFor();
    const configure = async (props: Record<string, unknown>) => page.evaluate(props => {
      const state = window as unknown as { otpRequests: string[] };
      state.otpRequests = [];
      window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", props: {
        label: "رمز", fieldLabel: "رقم", ...props,
        onChange: function onChange(next: string) {
          state.otpRequests.push(next);
          if (props.acceptEdits) window.dispatchEvent(new MessageEvent("message", { data: {
            type: "fsds:config", props: { label: "رمز", fieldLabel: "رقم", ...props, value: next, onChange },
          } }));
        },
      } } }));
    }, props);
    const requests = () => page.evaluate(() => (window as unknown as { otpRequests: string[] }).otpRequests);
    const fields = page.locator("input");
    await configure({ value: "1234" });
    await expect(fields.nth(3)).toHaveValue("4");
    await fields.nth(1).fill("9");
    await expect(fields.nth(1)).toHaveValue("2");
    await expect.poll(requests).toEqual(["1934"]);
    await configure({ readOnly: true, value: "1234" });
    await expect(fields.nth(1)).toHaveAttribute("readonly", "");
    await fields.nth(1).focus();
    await page.keyboard.press("Backspace");
    await expect(fields.nth(1)).toHaveValue("2");
    await expect(fields.nth(1)).toBeFocused();
    await expect.poll(requests).toEqual([]);
    await configure({ disabled: true, value: "1234" });
    await expect(fields.nth(0)).toBeDisabled();
    await configure({ value: "1234", acceptEdits: true });
    await expect(fields.nth(3)).toHaveValue("4");
    await fields.nth(1).focus();
    await page.keyboard.press("Backspace");
    await expect(fields.nth(1)).toHaveValue("");
    await expect(fields.nth(2)).toHaveValue("3");
    await expect(fields.nth(3)).toHaveValue("4");
    await expect.poll(requests).toEqual(["1 34"]);
    await page.screenshot({ path: info.outputPath(`${framework}-hole.png`) });
  });
}

for (const framework of ["react", "vue", "svelte", "angular", "lit"]) {
  test(`${framework} defers segmented commits and navigation during composition`, async ({ page }) => {
    await page.goto(`/preview/${framework}/OTP`);
    await page.locator("body[data-fsds-ready]").waitFor();
    await page.evaluate(() => {
      const state = window as unknown as { requests: string[] };
      state.requests = [];
      window.dispatchEvent(new MessageEvent("message", { data: { type: "fsds:config", tokenCss: "", props: {
        label: "確認", fieldLabel: "文字", mode: "alphanumeric", onChange: (value: string) => state.requests.push(value),
      } } }));
    });
    const fields = page.getByRole("textbox", { name: "文字" });
    await fields.first().focus();
    const requests = () => page.evaluate(() => (window as unknown as { requests: string[] }).requests);
    await fields.first().evaluate(node => {
      const input = node as HTMLInputElement;
      input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      input.value = "n";
      input.dispatchEvent(new InputEvent("input", { bubbles: true, data: "n", isComposing: true }));
      for (const key of ["ArrowRight", "Backspace"]) {
        input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key, isComposing: true }));
      }
    });
    expect(await requests()).toEqual([]);
    await expect(fields.first()).toBeFocused();
    await fields.first().evaluate(node => {
      const input = node as HTMLInputElement;
      input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "ñ" }));
      input.value = "ñ";
      input.dispatchEvent(new InputEvent("input", { bubbles: true, data: "ñ" }));
    });
    expect(await requests()).toEqual(["ñ"]);
    await expect(fields.nth(1)).toBeFocused();
  });
}
