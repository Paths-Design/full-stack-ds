// @generated:start imports
import { describe, expect, it, vi, afterEach } from "vitest";
import type { Component } from "svelte";
import { render, fireEvent } from "@testing-library/svelte";
import { axe } from "vitest-axe";
import Command from "../Command.svelte";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Command — unit", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders with default props", () => {
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "placeholder", "open": true } });
    const root = document.body.querySelector<HTMLElement>(".command");
    expect(root).not.toBeNull();
  });

  it("applies the base CSS class", () => {
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "placeholder", "open": true } });
    const root = document.body.querySelector<HTMLElement>(".command");
    expect(root).not.toBeNull();
    expect(root?.className).toContain("command");
  });

  it("merges custom class", () => {
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "placeholder", "open": true, "class": "custom" } });
    const root = document.body.querySelector<HTMLElement>(".command");
    expect(root).not.toBeNull();
    expect(root?.className).toContain("command");
    expect(root?.className).toContain("custom");
  });

  it("closes on Escape key", async () => {
    const onOpenChangeSpy = vi.fn();
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "placeholder", "open": true, "onOpenChange": onOpenChangeSpy } });
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
  });

  it("closes on overlay click", async () => {
    const onOpenChangeSpy = vi.fn();
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "placeholder", "open": true, "onOpenChange": onOpenChangeSpy } });
    const root = document.body.querySelector<HTMLElement>(".command");
    expect(root).not.toBeNull();
    await fireEvent.click(root!.querySelector(".command__overlay")!);
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
  });
});

describe("Command — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    render(Command as unknown as Component<Record<string, unknown>>, { props: { "placeholder": "placeholder", "searchLabel": "placeholder", "emptyMessage": "placeholder", "label": "Test Command", "open": true } });
    const root = document.body.querySelector<HTMLElement>(".command");
    expect(root).not.toBeNull();
    const results = await axe(root as Element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
import CommandGroup from "../CommandGroup.svelte";
import CommandItem from "../CommandItem.svelte";
import CommandList from "../CommandList.svelte";

describe("Command — compound parts", () => {
  it("mounts CommandGroup with tag and base class", () => {
    const { container } = render(CommandGroup as Component, {
      props: { "data-testid": "command-commandgroup" },
    });
    const root = container.querySelector('[data-testid="command-commandgroup"]');
    expect(root).toBeTruthy();
    expect(root!.tagName.toLowerCase()).toBe("div");
    expect(root!.className.split(/\s+/)).toContain("command__group");
  });

  it("mounts CommandItem with tag and base class", () => {
    const { container } = render(CommandItem as Component, {
      props: { "data-testid": "command-commanditem" },
    });
    const root = container.querySelector('[data-testid="command-commanditem"]');
    expect(root).toBeTruthy();
    expect(root!.tagName.toLowerCase()).toBe("li");
    expect(root!.className.split(/\s+/)).toContain("command__item");
  });

  it("mounts CommandList with tag and base class", () => {
    const { container } = render(CommandList as Component, {
      props: { "data-testid": "command-commandlist" },
    });
    const root = container.querySelector('[data-testid="command-commandlist"]');
    expect(root).toBeTruthy();
    expect(root!.tagName.toLowerCase()).toBe("ul");
    expect(root!.className.split(/\s+/)).toContain("command__list");
  });
});


// @custom:end
