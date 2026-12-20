// @generated:start imports
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { OTP } from "../OTP";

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

describe("OTP — unit", () => {
  it("renders with default props", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} />);
    expect(screen.getByTestId("otp")).toBeInTheDocument();
  });

  it("applies the base CSS class", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} />);
    expect(screen.getByTestId("otp")).toHaveClass("otp");
  });

  it("merges custom className", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} className="custom" />);
    expect(screen.getByTestId("otp")).toHaveClass("otp", "custom");
  });

  it("has the correct ARIA role", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} />);
    expect(screen.getByTestId("otp")).toHaveAttribute("role", "group");
  });

  it("applies mode=numeric variant class", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} mode="numeric" />);
    expect(screen.getByTestId("otp")).toHaveClass("otp--numeric");
  });

  it("applies mode=alphanumeric variant class", () => {
    render(<OTP data-testid="otp" label={"placeholder"} fieldLabel={"placeholder"} mode="alphanumeric" />);
    expect(screen.getByTestId("otp")).toHaveClass("otp--alphanumeric");
  });
});

describe("OTP — accessibility", () => {
  it("has no unexpected axe violations with default props", async () => {
    const { baseElement } = render(<><OTP label="Test OTP" fieldLabel={"placeholder"} /></>);
    const component = baseElement.querySelector('[data-fsds-component="otp"]');
    expect(component).not.toBeNull();
    const results = await axe(component!, componentAxeOptions) as unknown as { violations: Array<{ id: string }> };
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
// @generated:end

// @custom:start tests
// FEAT-CHANNEL-UPDATE-OPERATIONS-01 — the set-char-at-index update operation
// wired on the OTP field's `input` event. These pin the A2 behavioral claim
// for React (a second framework, Vue, pins the same claim in its own suite).
import { fireEvent } from "@testing-library/react";

describe("OTP — field naming", () => {
  it("names every repeated field and honors the consumer override", () => {
    const { rerender } = render(<OTP label="رمز" fieldLabel="رقم" length={4} />);
    expect(
      screen.getAllByRole("textbox", { name: "رقم" }),
    ).toHaveLength(4);

    rerender(<OTP label="رمز" length={4} fieldLabel="Verification code digit" />);
    expect(
      screen.getAllByRole("textbox", { name: "Verification code digit" }),
    ).toHaveLength(4);
  });
});

describe("OTP — set-char-at-index (channelUpdate setCharAt)", () => {
  const fields = () =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>("input[data-otp-index]"),
    );

  it("typing in field N sets character N without overwriting the rest", () => {
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" data-testid="otp" length={4} defaultValue="12" onChange={onChange} />);
    // Type "9" into field index 2. Expected next value: "12" + "9" at index 2
    // → slice(0,2)="12", char="9", slice(3)="" → "129".
    fireEvent.input(fields()[2], { target: { value: "9" } });
    expect(onChange).toHaveBeenLastCalledWith("129");
  });

  it("replacing an existing character preserves the surrounding positions", () => {
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" data-testid="otp" length={4} defaultValue="1234" onChange={onChange} />);
    // Replace index 1 with "0": slice(0,1)="1", "0", slice(2)="34" → "1034".
    fireEvent.input(fields()[1], { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith("1034");
  });

  it("rejects letters by default without moving focus or notifying the owner", () => {
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" length={4} defaultValue="00" onChange={onChange} />);
    fields()[2].focus();
    fireEvent.input(fields()[2], { target: { value: "x" } });
    expect(fields()[2].value).toBe("");
    expect(document.activeElement).toBe(fields()[2]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("completes one accepted transition, preserving leading zeroes and interior holes", async () => {
    const onComplete = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" length={4} defaultValue="00" onComplete={onComplete} />);
    fireEvent.input(fields()[3], { target: { value: "2" } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.input(fields()[2], { target: { value: "1" } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(onComplete.mock.calls).toEqual([["0012"]]);
    fireEvent.input(fields()[2], { target: { value: "1" } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(onComplete.mock.calls).toEqual([["0012"]]);
  });

  it("observes a delayed controlled acceptance once, using the latest callback", async () => {
    const onChange = vi.fn();
    const before = vi.fn();
    const accepted = vi.fn();
    const code = (value: string, onComplete: (v: string) => void) =>
      <OTP label="رمز" fieldLabel="رقم" length={4} value={value} onChange={onChange} onComplete={onComplete} />;
    const { rerender } = render(code("001", before));
    fireEvent.input(fields()[3], { target: { value: "2" } });
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(onChange.mock.calls).toEqual([["0012"]]);
    expect(before).not.toHaveBeenCalled();
    rerender(code("001", accepted));
    rerender(code("0012", accepted));
    rerender(code("0012", accepted));
    expect(fields().map(field => field.value).join("")).toBe("0012");
    expect(accepted.mock.calls).toEqual([["0012"]]);
    expect(before).not.toHaveBeenCalled();
  });

  it("discards a pending edit when an unrelated controlled value is committed", () => {
    const onComplete = vi.fn();
    const code = (value: string) => <OTP label="رمز" fieldLabel="رقم" length={4} value={value} onComplete={onComplete} />;
    const { rerender } = render(code("001"));
    fireEvent.input(fields()[3], { target: { value: "2" } });
    rerender(code("33"));
    rerender(code("0012"));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("leaves a refused controlled edit incomplete", async () => {
    const onComplete = vi.fn();
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" length={4} value="001" onChange={onChange} onComplete={onComplete} />);
    fireEvent.input(fields()[3], { target: { value: "2" } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(fields()[3].value).toBe("");
    expect(onChange.mock.calls).toEqual([["0012"]]);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("distributes a paste as one accepted edit using the declared mode", async () => {
    const onComplete = vi.fn();
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" length={4} mode="alphanumeric" onChange={onChange} onComplete={onComplete} />);
    expect(fields()[0].inputMode).toBe("text");
    fireEvent.paste(fields()[0], { clipboardData: { getData: () => "0bC2" } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(fields().map(el => el.value).join("")).toBe("0bC2");
    expect(onChange.mock.calls).toEqual([["0bC2"]]);
    expect(onComplete.mock.calls).toEqual([["0bC2"]]);
  });

  it("takes the LAST character when a field briefly holds more than one (paste non-claim)", () => {
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" mode="alphanumeric" data-testid="otp" length={4} defaultValue="" onChange={onChange} />);
    // A field momentarily holding "ab" keeps only the last char at that index.
    fireEvent.input(fields()[0], { target: { value: "ab" } });
    expect(onChange).toHaveBeenLastCalledWith("b");
  });

  it("clears the position when the payload is empty (backspace)", () => {
    const onChange = vi.fn();
    render(<OTP label="رمز" fieldLabel="رقم" data-testid="otp" length={4} defaultValue="12" onChange={onChange} />);
    // Clearing the first position retains the second digit at index 1.
    fireEvent.input(fields()[0], { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(" 2");
  });
});
// @custom:end
