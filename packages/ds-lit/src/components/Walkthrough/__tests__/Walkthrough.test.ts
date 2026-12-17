// @generated:start imports
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import "../Walkthrough";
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

const requiredProps = { "label": "placeholder", "nextLabel": "placeholder", "skipText": "placeholder", "skipLabel": "placeholder", "previousText": "placeholder", "previousStepLabel": "placeholder" };

describe("Walkthrough — unit", () => {
  it("renders with default props", async () => {
    const { element } = await renderElement("fsds-walkthrough");
    expect(element).toBeInstanceOf(HTMLElement);
  });

  it("applies the base CSS class", async () => {
    const { element } = await renderElement("fsds-walkthrough");
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough");
  });

  it("applies placement=top variant class", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "placement": "top" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough--top");
  });

  it("applies placement=bottom variant class", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "placement": "bottom" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough--bottom");
  });

  it("applies placement=left variant class", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "placement": "left" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough--left");
  });

  it("applies placement=right variant class", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "placement": "right" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough--right");
  });

  it("applies placement=auto variant class", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "placement": "auto" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("walkthrough--auto");
  });
});

describe("Walkthrough — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { element } = await renderElement("fsds-walkthrough", { "label": "placeholder", "nextLabel": "placeholder", "skipText": "placeholder", "skipLabel": "placeholder", "previousText": "placeholder", "previousStepLabel": "placeholder" }, [{"slotName":"title","html":"<span>Test Walkthrough title</span>"},{"slotName":"description","html":"<span>Test Walkthrough description</span>"}]);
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

// @custom:end
