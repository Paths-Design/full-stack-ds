// @generated:start imports
import { describe, expect, it } from "vitest";
import { createRawSnippet, type Component } from "svelte";
import { render } from "@testing-library/svelte";
import { axe } from "vitest-axe";
import Alert from "../Alert.svelte";
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Alert — unit", () => {
  it("renders with default props", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder" } });
    expect(container.firstElementChild).toBeTruthy();
  });

  it("applies the base CSS class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder" } });
    expect(container.firstElementChild?.className).toContain("alert");
  });

  it("merges custom class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "class": "custom" } });
    expect(container.firstElementChild?.className).toContain("alert");
    expect(container.firstElementChild?.className).toContain("custom");
  });

  it("has the correct ARIA role", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder" } });
    expect(container.firstElementChild?.getAttribute("role")).toBe("alert");
  });

  it("applies intent=info variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "intent": "info" } });
    expect(container.firstElementChild?.className).toContain("alert--info");
  });

  it("applies intent=success variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "intent": "success" } });
    expect(container.firstElementChild?.className).toContain("alert--success");
  });

  it("applies intent=warning variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "intent": "warning" } });
    expect(container.firstElementChild?.className).toContain("alert--warning");
  });

  it("applies intent=danger variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "intent": "danger" } });
    expect(container.firstElementChild?.className).toContain("alert--danger");
  });

  it("applies level=inline variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "level": "inline" } });
    expect(container.firstElementChild?.className).toContain("alert--inline");
  });

  it("applies level=section variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "level": "section" } });
    expect(container.firstElementChild?.className).toContain("alert--section");
  });

  it("applies level=page variant class", () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "level": "page" } });
    expect(container.firstElementChild?.className).toContain("alert--page");
  });
});

describe("Alert — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { container } = render(Alert as unknown as Component<Record<string, unknown>>, { props: { "dismissLabel": "placeholder", "aria-label": "Test Alert", "children": createRawSnippet(() => ({ render: () => "<span>content</span>" })) } });
    const results = await axe(container, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
import AlertBody from "../AlertBody.svelte";
import AlertTitle from "../AlertTitle.svelte";

describe("Alert — compound parts", () => {
  it("mounts AlertBody with tag and base class", () => {
    const { container } = render(AlertBody as Component, {
      props: { "data-testid": "alert-alertbody" },
    });
    const root = container.querySelector('[data-testid="alert-alertbody"]');
    expect(root).toBeTruthy();
    expect(root!.tagName.toLowerCase()).toBe("div");
    expect(root!.className.split(/\s+/)).toContain("alert__body");
  });

  it("mounts AlertTitle with tag and base class", () => {
    const { container } = render(AlertTitle as Component, {
      props: { "data-testid": "alert-alerttitle" },
    });
    const root = container.querySelector('[data-testid="alert-alerttitle"]');
    expect(root).toBeTruthy();
    expect(root!.tagName.toLowerCase()).toBe("h3");
    expect(root!.className.split(/\s+/)).toContain("alert__title");
  });
});


// @custom:end
