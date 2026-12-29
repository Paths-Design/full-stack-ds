// @generated:start imports
import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { axe } from "vitest-axe";
import { Toast } from "../Toast";

declare module "vitest" {
  interface Assertion<T> {
    // The positional T keeps this augmentation mergeable with vitest's
    // own Assertion<T = any> declaration (TS2428 fires on any rename);
    // the expected param references it so it is never an unused type param.
    toHaveNoViolations(expected?: T): void;
  }
}
// @generated:end

// @generated:start tests
const componentAxeOptions = {
  rules: {
    // `region` asks whether all page content is landmark-contained.
    // These tests scan one component subtree, not a complete page.
    region: { enabled: false },
  },
};

describe("Toast — unit", () => {
  it("renders with default props", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toBeInTheDocument();
  });

  it("applies the base CSS class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast");
  });

  it("merges custom className", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} className="custom" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast", "custom");
  });

  it("has the correct ARIA role", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveAttribute("role", "region");
  });

  it("applies variant=info variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} variant="info" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--info");
  });

  it("applies variant=success variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} variant="success" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--success");
  });

  it("applies variant=warning variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} variant="warning" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--warning");
  });

  it("applies variant=error variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} variant="error" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--error");
  });

  it("applies politeness=polite variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} politeness="polite" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--polite");
  });

  it("applies politeness=assertive variant class", () => {
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} politeness="assertive" open={true}><span>content</span></Toast>);
    expect(screen.getByTestId("toast")).toHaveClass("toast--assertive");
  });

  it("closes on Escape key", () => {
    const onOpenChangeSpy = vi.fn();
    render(<Toast data-testid="toast" regionLabel={"placeholder"} dismissLabel={"placeholder"} open={true} onOpenChange={onOpenChangeSpy}><span>content</span></Toast>);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(onOpenChangeSpy).not.toHaveBeenCalled();
      const owner = document.querySelector<HTMLElement>(".toast__item");
      expect(owner).not.toBeNull();
      const control = owner!.querySelector<HTMLElement>("button, input, [tabindex]") ?? owner!;
      control.focus();
      expect((control.getRootNode() as Document | ShadowRoot).activeElement).toBe(control);
      control.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
      control.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
      expect(onOpenChangeSpy).not.toHaveBeenCalled();
      control.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
      expect(onOpenChangeSpy).toHaveBeenCalledTimes(1);
    });
    expect(onOpenChangeSpy).toHaveBeenCalledWith(false);
  });
});

describe("Toast — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { baseElement } = render(<><Toast regionLabel="Test Toast" dismissLabel={"placeholder"} open={true}><span>content</span></Toast></>);
    const component = baseElement.querySelector('[data-fsds-component="toast"]');
    expect(component).not.toBeNull();
    const results = await axe(component!, componentAxeOptions) as unknown as { violations: Array<{ id: string }> };
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
describe("Toast — action slot and live-region roles", () => {
  it("renders a filled action slot inside the action wrapper", () => {
    render(
      <Toast regionLabel="Notifications" dismissLabel="Dismiss" open={true} slots={{ action: <button type="button">Undo</button> }}>
        Deleted
      </Toast>,
    );
    const wrappers = document.body.querySelectorAll(".toast__action");
    expect(wrappers).toHaveLength(1);
    expect(wrappers[0].querySelector("button")?.textContent).toBe("Undo");
  });

  it("renders no empty action wrapper when the slot is unfilled", () => {
    render(<Toast regionLabel="Notifications" dismissLabel="Dismiss" open={true}>Deleted</Toast>);
    expect(document.body.querySelector(".toast__action")).toBeNull();
  });

  it("is a labelled region whose aria-live follows politeness, never an alert", () => {
    const { rerender } = render(<Toast regionLabel="Notifications" dismissLabel="Dismiss" data-testid="toast" open={true}>Saved</Toast>);
    const root = screen.getByTestId("toast");
    expect(root.getAttribute("role")).toBe("region");
    expect(root.getAttribute("aria-label")).toBe("Notifications");
    expect(root.getAttribute("aria-live")).toBe("polite");
    expect(root.querySelector(".toast__item")?.getAttribute("role")).toBe("status");
    expect(document.body.querySelector('[role="alert"]')).toBeNull();

    rerender(<Toast regionLabel="Notifications" dismissLabel="Dismiss" data-testid="toast" open={true} politeness="assertive">Saved</Toast>);
    expect(screen.getByTestId("toast").getAttribute("aria-live")).toBe("assertive");
  });
});
// @custom:end
