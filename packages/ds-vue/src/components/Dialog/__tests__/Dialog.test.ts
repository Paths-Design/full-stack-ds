// @generated:start imports
import { describe, it, expect, vi, afterEach } from "vitest";
import type { Component } from "vue";
import { mount } from "@vue/test-utils";
import { axe } from "vitest-axe";
import Dialog from "../Dialog.vue";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Dialog — unit", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders with default props", () => {
    const wrapper = mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" } });
    expect(wrapper.element).toBeTruthy();
  });

  it("applies the base CSS class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog")).toBe(true);
  });

  it("merges custom class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true }, attrs: { "data-testid": "dialog", "class": "custom" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog")).toBe(true);
    expect(root?.classList.contains("custom")).toBe(true);
  });

  it("forwards data-testid to the rendered element", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    expect(document.body.querySelector('[data-testid="dialog"]')).not.toBeNull();
  });

  it("applies size=sm variant class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "size": "sm" }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog--sm")).toBe(true);
  });

  it("applies size=md variant class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "size": "md" }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog--md")).toBe(true);
  });

  it("applies size=lg variant class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "size": "lg" }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog--lg")).toBe(true);
  });

  it("applies size=xl variant class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "size": "xl" }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog--xl")).toBe(true);
  });

  it("applies size=full variant class", () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "size": "full" }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    expect(root?.classList.contains("dialog--full")).toBe(true);
  });

  it("closes on Escape key", async () => {
    const onOpenChangeSpy = vi.fn();
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "onOpenChange": onOpenChangeSpy }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
  });

  it("closes on overlay click", async () => {
    const onOpenChangeSpy = vi.fn();
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true, "onOpenChange": onOpenChangeSpy }, attrs: { "data-testid": "dialog" }, slots: { "default": "content" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    root?.querySelector<HTMLElement>(".dialog__backdrop")?.click();
    await Promise.resolve();
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
  });
});

describe("Dialog — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    mount(Dialog as Component, { props: { "closeLabel": "placeholder", "open": true }, attrs: { "data-testid": "dialog" }, slots: { "default": "<span>content</span>", "title": "<span>Test Dialog title</span>" }, attachTo: document.body });
    const root = document.body.querySelector<HTMLElement>(".dialog");
    expect(root).not.toBeNull();
    const results = await axe(root as Element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
import DialogBody from "../DialogBody.vue";
import DialogFooter from "../DialogFooter.vue";
import DialogHeader from "../DialogHeader.vue";
import DialogTitle from "../DialogTitle.vue";
describe("Dialog — portal (FEAT-PORTAL-MECHANISM-CROSS-FRAMEWORK-01)", () => {
  it("teleports the dialog root to document.body, escaping an ancestor stacking context", () => {
    // A transform/overflow ancestor creates a stacking context that would clip
    // a merely-fixed dialog. Vue's <Teleport to="body"> relocates the root so
    // its DOM parent is document.body, NOT the ancestor the consumer nests it in.
    const host = document.createElement("div");
    host.style.transform = "translateZ(0)";
    host.style.overflow = "hidden";
    document.body.appendChild(host);

    const wrapper = mount(Dialog as Component, {
      props: { open: true, dismissible: true, ariaLabel: "تأكيد", closeLabel: "إغلاق" },
      slots: { default: "body content" },
      attachTo: host,
    });

    try {
      const dialogRoot = document.body.querySelector<HTMLElement>(".dialog");
      expect(dialogRoot).not.toBeNull();
      expect(dialogRoot?.parentElement).toBe(document.body);
      expect(host.contains(dialogRoot)).toBe(false);
      expect(dialogRoot?.querySelector('[role="dialog"]')).toHaveAccessibleName("تأكيد");
      expect(dialogRoot?.querySelector("button.dialog__closeButton")).toHaveAccessibleName("إغلاق");
    } finally {
      wrapper.unmount();
      host.remove();
    }
    expect(document.body.querySelector(".dialog")).toBeNull();
  });
});

describe("Dialog — compound parts", () => {
  it("mounts DialogBody with tag, base class, and slot content", () => {
    const wrapper = mount(DialogBody as Component, {
      slots: { default: "Dialog part" },
      attrs: { "data-testid": "dialog-dialogbody" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("div");
    expect(wrapper.classes()).toContain("dialog__body");
    expect(wrapper.text()).toContain("Dialog part");
  });

  it("mounts DialogFooter with tag, base class, and slot content", () => {
    const wrapper = mount(DialogFooter as Component, {
      slots: { default: "Dialog part" },
      attrs: { "data-testid": "dialog-dialogfooter" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("div");
    expect(wrapper.classes()).toContain("dialog__footer");
    expect(wrapper.text()).toContain("Dialog part");
  });

  it("mounts DialogHeader with tag, base class, and slot content", () => {
    const wrapper = mount(DialogHeader as Component, {
      slots: { default: "Dialog part" },
      attrs: { "data-testid": "dialog-dialogheader" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("div");
    expect(wrapper.classes()).toContain("dialog__header");
    expect(wrapper.text()).toContain("Dialog part");
  });

  it("mounts DialogTitle with tag, base class, and slot content", () => {
    const wrapper = mount(DialogTitle as Component, {
      slots: { default: "Dialog part" },
      attrs: { "data-testid": "dialog-dialogtitle" },
    });
    expect(wrapper.element.tagName.toLowerCase()).toBe("h3");
    expect(wrapper.classes()).toContain("dialog__title");
    expect(wrapper.text()).toContain("Dialog part");
  });
});
// @custom:end
