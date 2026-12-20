// @generated:start imports
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import "../OTP";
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

const requiredProps = { "label": "placeholder", "fieldLabel": "placeholder" };

describe("OTP — unit", () => {
  it("renders with default props", async () => {
    const { element } = await renderElement("fsds-otp");
    expect(element).toBeInstanceOf(HTMLElement);
  });

  it("applies the base CSS class", async () => {
    const { element } = await renderElement("fsds-otp");
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("otp");
  });

  it("applies mode=numeric variant class", async () => {
    const { element } = await renderElement("fsds-otp", { "mode": "numeric" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("otp--numeric");
  });

  it("applies mode=alphanumeric variant class", async () => {
    const { element } = await renderElement("fsds-otp", { "mode": "alphanumeric" });
    const root = element.shadowRoot?.firstElementChild ?? element;
    expect(classTokens(root)).toContain("otp--alphanumeric");
  });
});

describe("OTP — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { element } = await renderElement("fsds-otp", { "label": "Test OTP", "fieldLabel": "placeholder" });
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
describe("controlled OTP completion", () => {
  it.each([true, false])("keeps a pending edit only if reset is canceled (canceled=%s)", async canceled => {
    const events: string[] = [];
    const { element } = await renderElement("fsds-otp", {
      ...requiredProps,
      length: 4,
      value: "001",
      onChange: (next: string) => events.push("change:" + next),
      onComplete: (next: string) => events.push("complete:" + next),
    });
    const control = element as import("../OTP").OTPElement;
    const last = control.shadowRoot!.querySelector<HTMLInputElement>('[data-otp-index="3"]')!;
    last.value = "2";
    last.dispatchEvent(new InputEvent("input", { data: "2", bubbles: true, composed: true }));
    await control.updateComplete;
    expect(events).toEqual(["change:0012"]);
    // The platform calls this hook only after a non-canceled form reset.
    if (!canceled) control.formResetCallback();
    await control.updateComplete;
    control.value = "0012";
    await control.updateComplete;
    expect(events).toEqual(canceled ? ["change:0012", "complete:0012"] : ["change:0012"]);
  });
});
// @custom:end
