// @generated:start imports
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import "../Progress";
// @generated:end

// @generated:start tests
const renderedContainers = new Set<HTMLElement>();
afterEach(() => {
  for (const container of renderedContainers) container.remove();
  renderedContainers.clear();
});

const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

const requiredProps = { "label": "placeholder" };

describe("Progress — unit", () => {
  it("renders with default props", async () => {
    const { element } = await renderElement("fsds-progress");
    expect(element).toBeInstanceOf(HTMLElement);
  });

  it("applies the base CSS class", async () => {
    const { element } = await renderElement("fsds-progress");
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress");
  });

  it("applies variant=linear variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "variant": "linear" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--linear");
  });

  it("applies variant=circular variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "variant": "circular" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--circular");
  });

  it("applies size=sm variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "size": "sm" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--sm");
  });

  it("applies size=md variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "size": "md" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--md");
  });

  it("applies size=lg variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "size": "lg" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--lg");
  });

  it("applies intent=info variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "intent": "info" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--info");
  });

  it("applies intent=success variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "intent": "success" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--success");
  });

  it("applies intent=warning variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "intent": "warning" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--warning");
  });

  it("applies intent=danger variant class", async () => {
    const { element } = await renderElement("fsds-progress", { "intent": "danger" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("progress--danger");
  });
});

describe("Progress — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { element } = await renderElement("fsds-progress", { "label": "Test Progress" });
    const results = await axe(element, componentAxeOptions);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

interface RenderedElement {
  element: HTMLElement;
  stack: Element | null | undefined;
}

interface LitTestElement extends HTMLElement {
  updateComplete?: Promise<unknown>;
  requestUpdate?: () => void;
}

interface AccessibilityContent {
  slotName?: string;
  html: string;
}

function classTokens(element: Element | null | undefined): string[] {
  return (element?.className ?? "").split(/\s+/).filter(Boolean);
}

async function renderElement(tagName: string, props: Record<string, unknown> = {}, content: AccessibilityContent[] = []): Promise<RenderedElement> {
  await customElements.whenDefined(tagName);
  const element = document.createElement(tagName) as LitTestElement;
  for (const fixture of content) {
    const template = document.createElement("template");
    template.innerHTML = fixture.html;
    const child = template.content.firstElementChild as HTMLElement | null;
    if (child && fixture.slotName) child.slot = fixture.slotName;
    element.append(template.content.cloneNode(true));
  }
  for (const [key, value] of Object.entries({ ...requiredProps, ...props })) {
    (element as unknown as Record<string, unknown>)[key] = value;
    if (typeof value === "boolean") {
      if (value) element.setAttribute(key, "");
    } else {
      element.setAttribute(key, String(value));
    }
  }
  const container = document.createElement("div");
  container.append(element);
  renderedContainers.add(container);
  document.body.append(container);
  element.requestUpdate?.();
  await element.updateComplete;
  // Named slots can schedule one follow-up render via slotchange.
  await Promise.resolve();
  await element.updateComplete;
  return { element, stack: element.shadowRoot?.querySelector("fsds-stack") };
}
// @generated:end

// @custom:start tests
import { LitElement } from "lit";

it.each(["linear", "circular"])("restores the absent %s fill when the value attribute is removed", async variant => {
  const { element } = await renderElement("fsds-progress", { variant, label: "التقدم" });
  if (!(element instanceof LitElement)) throw new Error("Expected an upgraded Lit element");
  const fill = element.shadowRoot!.querySelector<HTMLElement>(".progress__fill")!;
  const bar = element.shadowRoot!.querySelector('[role="progressbar"]')!;
  const width = () => fill.style.getPropertyValue("--fsds-progress-fill-width");
  expect(width()).toBe("");
  element.setAttribute("value", "50");
  await element.updateComplete;
  expect(width()).toBe("50");
  expect(bar.getAttribute("aria-valuenow")).toBe("50");
  element.removeAttribute("value");
  await element.updateComplete;
  expect(bar.hasAttribute("aria-valuenow")).toBe(false);
  expect(width()).toBe("");
  element.setAttribute("value", "0");
  await element.updateComplete;
  expect(bar.getAttribute("aria-valuenow")).toBe("0");
  expect(width()).toBe("0");
});

// @custom:end
