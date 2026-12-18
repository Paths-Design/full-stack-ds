import { mount } from "@vue/test-utils";
import { h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import Command from "../Command.vue";
import CommandItem from "../CommandItem.vue";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function openPalette() {
  const actions: string[] = [];
  const showFirst = ref(true);
  const item = (label: string, attrs: Record<string, string> = {}) =>
    h(CommandItem, { ...attrs, onClick: () => actions.push(label) }, () => label);
  const wrapper = mount(Command, {
    attachTo: document.body,
    props: {
      open: true,
      label: "الأوامر",
      searchLabel: "البحث",
      placeholder: "ابحث",
      emptyMessage: "لا نتائج",
    },
    slots: {
      items: () => [
        showFirst.value && item("فتح"),
        item("معطّل", { "aria-disabled": "true" }),
        h("div", { hidden: true }, [item("مخفي")]),
        item("حفظ", { id: "save-action" }),
      ],
    },
  });
  const input = document.querySelector<HTMLInputElement>('[role="combobox"]')!;
  const list = document.getElementById(input.getAttribute("aria-controls")!)!;
  const options = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
  expect(options.map(option => option.textContent)).toEqual(["فتح", "معطّل", "مخفي", "حفظ"]);
  // jsdom has no layout. Give even the disabled and hidden options a box so
  // the test requires the command's semantic exclusion checks to work.
  for (const option of options) {
    const boxes = [new DOMRect(0, 0, 120, 32)];
    vi.spyOn(option, "getClientRects").mockReturnValue(
      Object.assign(boxes, { item: (i: number) => boxes[i] ?? null }),
    );
  }
  input.focus();
  function press(key: string, modifiers: KeyboardEventInit = {}) {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  }
  const active = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
  return { wrapper, input, list, options, showFirst, actions, press, active };
}

describe("Command keyboard interaction", () => {
  it("navigates eligible options, preserves focus and executes only the active action", () => {
    const { wrapper, input, list, options, actions, press, active } = openPalette();
    try {
      expect(input.getAttribute("aria-label")).toBe("البحث");
      expect(press("Enter")).toBe(false);
      expect(actions).toEqual([]);
      expect(press("ArrowDown")).toBe(true);
      expect(active()).toBe(options[0]);
      expect(list.contains(active())).toBe(true);
      expect(press("ArrowDown")).toBe(true);
      expect(active()).toBe(options[3]);
      expect(input.getAttribute("aria-activedescendant")).toBe("save-action");
      expect(press("ArrowDown")).toBe(true);
      expect(active()).toBe(options[0]);
      expect(press("ArrowUp")).toBe(true);
      expect(active()).toBe(options[3]);
      press("Home");
      expect(active()).toBe(options[0]);
      press("End");
      expect(active()).toBe(options[3]);
      expect(document.activeElement).toBe(input);
      expect(press("Enter")).toBe(true);
      expect(actions).toEqual(["حفظ"]);
    } finally {
      wrapper.unmount();
    }
  });

  it("leaves composing and modified keystrokes to the search input", () => {
    const { wrapper, options, actions, press, active } = openPalette();
    try {
      press("ArrowDown");
      expect(press("ArrowDown", { isComposing: true })).toBe(false);
      expect(press("Enter", { isComposing: true })).toBe(false);
      expect(press("End", { ctrlKey: true })).toBe(false);
      expect(press("Enter", { metaKey: true })).toBe(false);
      expect(active()).toBe(options[0]);
      expect(actions).toEqual([]);
    } finally {
      wrapper.unmount();
    }
  });

  it("clears stale references when an active result disappears or becomes disabled", async () => {
    const { wrapper, input, showFirst, actions, press, active } = openPalette();
    try {
      press("ArrowDown");
      expect(active()?.textContent).toBe("فتح");
      showFirst.value = false;
      await nextTick();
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
    } finally {
      wrapper.unmount();
    }
  });
});
