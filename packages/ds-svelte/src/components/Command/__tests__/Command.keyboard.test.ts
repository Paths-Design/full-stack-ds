import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CommandKeyboardFixture from "./CommandKeyboardFixture.svelte";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

async function openPalette() {
  const actions: string[] = [];
  const mounted = render(CommandKeyboardFixture, {
    props: { onActivate: (label: string) => actions.push(label) },
  });
  await tick();
  const input = document.querySelector<HTMLInputElement>('[role="combobox"]')!;
  const list = document.getElementById(input.getAttribute("aria-controls")!)!;
  const options = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
  expect(options.map(option => option.textContent)).toEqual(["فتح", "معطّل", "مخفي", "حفظ"]);
  // jsdom provides no layout. Even unavailable options receive a box so that
  // semantic exclusion must be implemented by Command itself.
  for (const option of options) {
    const boxes = [new DOMRect(0, 0, 120, 32)];
    vi.spyOn(option, "getClientRects").mockReturnValue(
      Object.assign(boxes, { item: (index: number) => boxes[index] ?? null }),
    );
  }
  input.focus();
  const press = (key: string, modifiers: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const active = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
  return { ...mounted, input, list, options, actions, press, active };
}

describe("Command keyboard interaction", () => {
  it("navigates eligible options and executes only the active action while retaining input focus", async () => {
    const { input, list, options, actions, press, active } = await openPalette();
    expect(input.getAttribute("aria-label")).toBe("البحث");
    expect(press("Enter")).toBe(false);
    expect(actions).toEqual([]);
    expect(press("ArrowDown")).toBe(true);
    expect(active()).toBe(options[0]);
    expect(list.contains(active())).toBe(true);
    expect(press("ArrowDown")).toBe(true);
    expect(active()).toBe(options[3]);
    expect(input.getAttribute("aria-activedescendant")).toBe("save-action");
    press("ArrowDown");
    expect(active()).toBe(options[0]);
    press("ArrowUp");
    expect(active()).toBe(options[3]);
    press("Home");
    expect(active()).toBe(options[0]);
    press("End");
    expect(active()).toBe(options[3]);
    expect(document.activeElement).toBe(input);
    expect(press("Enter")).toBe(true);
    expect(actions).toEqual(["حفظ"]);
  });

  it("leaves composition and modified keys to the search input", async () => {
    const { options, actions, press, active } = await openPalette();
    press("ArrowDown");
    expect(press("ArrowDown", { isComposing: true })).toBe(false);
    expect(press("Enter", { isComposing: true })).toBe(false);
    expect(press("End", { ctrlKey: true })).toBe(false);
    expect(press("Enter", { metaKey: true })).toBe(false);
    expect(active()).toBe(options[0]);
    expect(actions).toEqual([]);
  });

  it("clears active references after removal and excludes results disabled after navigation", async () => {
    const { rerender, input, actions, press, active } = await openPalette();
    press("ArrowDown");
    expect(active()?.textContent).toBe("فتح");
    await rerender({ showFirst: false });
    await tick();
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    expect(press("Enter")).toBe(false);
    press("ArrowDown");
    expect(active()?.textContent).toBe("حفظ");
    active()!.setAttribute("aria-disabled", "true");
    await Promise.resolve();
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    expect(press("ArrowDown")).toBe(false);
    expect(press("Enter")).toBe(false);
    expect(actions).toEqual([]);
  });
});
