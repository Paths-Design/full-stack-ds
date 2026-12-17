import { describe, expect, it, vi } from "vitest";
import { ChipElement } from "../Chip";
import type { ButtonElement } from "../../Button/Button";

describe("Chip action and dismissal are independent", () => {
  it("updates the action title from both a property and markup independently of dismissal", async () => {
    const chip = new ChipElement();
    chip.dismissible = true;
    chip.dismissLabel = "إزالة";
    document.body.append(chip);
    try {
      await chip.updateComplete;
      const action = chip.shadowRoot!.querySelector<ButtonElement>(".chip__action")!;
      const dismiss = chip.shadowRoot!.querySelector<ButtonElement>(".chip__dismiss")!;
      const check = async (expected: string | null) => {
        await chip.updateComplete;
        await Promise.all([action.updateComplete, dismiss.updateComplete]);
        expect(action.shadowRoot!.querySelector("button")!.getAttribute("title")).toBe(expected);
        expect(dismiss.shadowRoot!.querySelector("button")!.hasAttribute("title")).toBe(false);
      };
      chip.title = "تعديل";
      await check("تعديل");
      chip.setAttribute("title", "編集");
      await check("編集");
      chip.removeAttribute("title");
      await check(null);
    } finally {
      chip.remove();
    }
  });

  it("passes both false and true to the action button and clears omitted toggle states", async () => {
    const chip = new ChipElement();
    chip.dismissible = true;
    chip.dismissLabel = "إزالة";
    chip.textContent = "موضوع";
    chip.onClick = vi.fn();
    chip.onDismiss = vi.fn();
    document.body.append(chip);
    try {
      await chip.updateComplete;
      const action = chip.shadowRoot!.querySelector<ButtonElement>(".chip__action")!;
      const dismiss = chip.shadowRoot!.querySelector<ButtonElement>(".chip__dismiss")!;
      await dismiss.updateComplete;
      const remove = dismiss.shadowRoot!.querySelector("button")!;
      expect(remove.getAttribute("aria-label")).toBe("إزالة");
      expect(dismiss.hasAttribute("aria-label")).toBe(false);
      chip.ariaLabel = "編集";
      await chip.updateComplete;
      await action.updateComplete;
      const inner = action.shadowRoot!.querySelector("button")!;
      expect(inner.getAttribute("aria-label")).toBe("編集");
      expect(chip.hasAttribute("aria-label")).toBe(false);
      expect(action.hasAttribute("aria-label")).toBe(false);
      chip.setAttribute("aria-label", "تعديل");
      await chip.updateComplete;
      await action.updateComplete;
      expect(inner.getAttribute("aria-label")).toBe("تعديل");
      chip.ariaLabel = "変更";
      await chip.updateComplete;
      await action.updateComplete;
      expect(inner.getAttribute("aria-label")).toBe("変更");
      expect(chip.hasAttribute("aria-label")).toBe(false);
      chip.setAttribute("aria-label", "تعديل");
      await chip.updateComplete;
      await action.updateComplete;
      expect(inner.getAttribute("aria-label")).toBe("تعديل");
      chip.removeAttribute("aria-label");
      await chip.updateComplete;
      await action.updateComplete;
      expect(inner.hasAttribute("aria-label")).toBe(false);
      expect(remove.getAttribute("aria-label")).toBe("إزالة");
      for (const state of [null, "false", "true", "false", null]) {
        chip.ariaPressed = state;
        chip.ariaExpanded = state;
        await chip.updateComplete;
        await action.updateComplete;
        const toggle = action.shadowRoot!.querySelector("button")!;
        expect(toggle.getAttribute("aria-pressed")).toBe(state);
        expect(toggle.getAttribute("aria-expanded")).toBe(state);
        expect(remove.hasAttribute("aria-pressed")).toBe(false);
        expect(remove.hasAttribute("aria-expanded")).toBe(false);
      }
      remove.click();
      expect(chip.onDismiss).toHaveBeenCalledTimes(1);
      expect(chip.onClick).not.toHaveBeenCalled();
      action.shadowRoot!.querySelector("button")!.click();
      expect(chip.onClick).toHaveBeenCalledTimes(1);
      expect(chip.onDismiss).toHaveBeenCalledTimes(1);
    } finally {
      chip.remove();
    }
  });
});
