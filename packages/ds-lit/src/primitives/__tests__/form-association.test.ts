import { CalendarElement } from "../../components/Calendar/Calendar.js";
import { OTPElement } from "../../components/OTP/OTP.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InputElement } from "../../components/Input/Input.js";
import { CheckboxElement } from "../../components/Checkbox/Checkbox.js";
import { RadioGroupElement } from "../../components/RadioGroup/RadioGroup.js";

// Observe exactly what crosses the ElementInternals boundary. Real outer
// form ownership and validation require the separate installed browser test.
function capture() {
  const setFormValue = vi.fn<(value: FormData) => void>();
  const setValidity = vi.fn();
  vi.spyOn(HTMLElement.prototype, "attachInternals").mockReturnValue({ setFormValue, setValidity } as unknown as ElementInternals);
  const entries = () => Array.from(setFormValue.mock.calls.at(-1)![0].entries());
  return { entries, setValidity };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("shadow form submission", () => {
  it("tracks validation and successful entries, resetting to a nonempty default without a callback", async () => {
    const { entries, setValidity } = capture();
    const host = Object.assign(new InputElement(), { name: "account", required: true, defaultValue: "نور", onChange: vi.fn() });
    document.body.append(host);
    await host.updateComplete;
    const field = host.shadowRoot!.querySelector("input")!;
    expect(entries()).toEqual([["account", "نور"]]);
    field.value = "";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await host.updateComplete;
    expect(entries()).toEqual([["account", ""]]);
    expect(setValidity.mock.calls.at(-1)![0].valueMissing).toBe(true);
    expect(setValidity.mock.calls.at(-1)![2]).toBe(field);
    host.formResetCallback();
    expect(entries()).toEqual([["account", "نور"]]);
    expect(setValidity.mock.calls.at(-1)).toEqual([{}]);
    expect(host.onChange).toHaveBeenCalledExactlyOnceWith("");
    host.name = "";
    await host.updateComplete;
    expect(entries()).toEqual([]);
  });

  it("publishes accepted entries and validity before notifying synchronous form readers", async () => {
    const { entries, setValidity } = capture();
    const snapshots: unknown[] = [];
    const host = Object.assign(new InputElement(), {
      name: "account", required: true,
      onChange: () => snapshots.push([entries(), setValidity.mock.calls.at(-1)![0]]),
    });
    document.body.append(host);
    await host.updateComplete;
    const input = host.shadowRoot!.querySelector("input")!;
    input.value = "نور";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(snapshots).toEqual([[[["account", "نور"]], {}]]);
    expect(entries()).toEqual([["account", "نور"]]);
  });

  it("publishes checkbox changes before the callback and before the next frame", async () => {
    const { entries } = capture();
    const snapshots: unknown[] = [];
    const host = Object.assign(new CheckboxElement(), {
      name: "gate", ariaLabel: "موافقة", onChange: () => snapshots.push(entries()),
    });
    document.body.append(host);
    await host.updateComplete;
    host.shadowRoot!.querySelector("input")!.click();
    expect(snapshots).toEqual([[["gate", "on"]]]);
    expect(entries()).toEqual([["gate", "on"]]);
  });

  it.each(["button", "reset", "submit", "image"])("omits a non-submitter %s", async type => {
    const { entries } = capture();
    const host = Object.assign(new InputElement(), { name: "action", type, value: "go" });
    document.body.append(host);
    await host.updateComplete;
    expect(entries()).toEqual([]);
  });

  it("submits files, including an empty File for no selection, without writing a synthetic path", async () => {
    const { entries } = capture();
    const host = Object.assign(new InputElement(), { name: "upload", type: "file" });
    document.body.append(host);
    await host.updateComplete;
    const input = host.shadowRoot!.querySelector("input")!;
    expect(entries()).toEqual([["upload", expect.objectContaining({ name: "", size: 0, type: "application/octet-stream" })]]);
    const file = new File(["FSDS"], "ملف.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", { configurable: true, value: [file] });
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await host.updateComplete;
    expect(entries()).toEqual([["upload", expect.objectContaining({ name: "ملف.txt", size: 4, type: "text/plain" })]]);
  });

  it("submits accepted local date keys, distinguishes null from uncontrolled and restores a selection", async () => {
    const { entries } = capture();
    const dates = [new Date(2031, 2, 7), new Date(2031, 2, 9)];
    const host = Object.assign(new CalendarElement(), {
      ariaLabel: "التاريخ", nextMonthLabel: "التالي", previousMonthLabel: "السابق",
      mode: "range" as const, name: "stay", defaultValue: dates,
    });
    document.body.append(host);
    await host.updateComplete;
    expect(entries()).toEqual([["stay", "2031-03-07"], ["stay", "2031-03-09"]]);
    host.value = null;
    await host.updateComplete;
    expect(entries()).toEqual([]);
    host.formResetCallback();
    expect(entries()).toEqual([]);
    host.value = undefined;
    host.formResetCallback();
    expect(entries()).toEqual([["stay", "2031-03-07"], ["stay", "2031-03-09"]]);
    host.disabled = true;
    await host.updateComplete;
    expect(entries()).toEqual([]);
  });

  it("restores assembled digits synchronously and submits one named entry", async () => {
    const { entries } = capture();
    const host = Object.assign(new OTPElement(), {
      label: "الرمز", fieldLabel: "رقم", length: 4, defaultValue: "00", name: "code", onChange: vi.fn(),
    });
    document.body.append(host);
    await host.updateComplete;
    const fields = [...host.shadowRoot!.querySelectorAll<HTMLInputElement>("input[data-otp-index]")];
    expect(fields).toHaveLength(4);
    expect(entries()).toEqual([["code", "00"]]);
    fields[2]!.value = "1";
    fields[2]!.dispatchEvent(new Event("input", { bubbles: true }));
    await host.updateComplete;
    expect(entries()).toEqual([["code", "001"]]);
    host.formResetCallback();
    expect(entries()).toEqual([["code", "00"]]);
    expect(fields.map(field => field.value)).toEqual(["0", "0", "", ""]);
    expect(host.onChange).toHaveBeenCalledExactlyOnceWith("001");
    host.name = "";
    await host.updateComplete;
    expect(entries()).toEqual([]);
  });

  it("restores a declined checkbox change and keeps a controlled selection on reset", async () => {
    const { entries } = capture();
    const host = Object.assign(new CheckboxElement(), { name: "gate", checked: false, ariaLabel: "موافقة", onChange: vi.fn() });
    document.body.append(host);
    await host.updateComplete;
    const field = host.shadowRoot!.querySelector("input")!;
    field.click();
    expect(host.onChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(field.checked).toBe(false);
    expect(entries()).toEqual([]);
    host.checked = true;
    await host.updateComplete;
    expect(field.checked).toBe(true);
    expect(entries()).toEqual([["gate", "on"]]);
    host.formResetCallback();
    expect(entries()).toEqual([["gate", "on"]]);
    expect(host.onChange).toHaveBeenCalledTimes(1);
    host.value = "yes";
    await host.updateComplete;
    expect(entries()).toEqual([["gate", "yes"]]);
  });

  it("retains the control's disabled state when its enclosing fieldset is enabled", async () => {
    const { entries } = capture();
    const host = Object.assign(new InputElement(), { name: "city", defaultValue: "دبي" });
    document.body.append(host);
    await host.updateComplete;
    host.formDisabledCallback(true);
    await host.updateComplete;
    expect(entries()).toEqual([]);
    host.disabled = true;
    await host.updateComplete;
    host.formDisabledCallback(false);
    await host.updateComplete;
    expect(host.shadowRoot!.querySelector("input")!.disabled).toBe(true);
    expect(entries()).toEqual([]);
    host.disabled = false;
    await host.updateComplete;
    expect(entries()).toEqual([["city", "دبي"]]);
  });

  it("sends only the checked enabled radio, and restores the original selection", async () => {
    const { entries } = capture();
    const host = Object.assign(new RadioGroupElement(), {
      name: "plan", defaultValue: "a", options: [{ label: "أ", value: "a" }, { label: "ب", value: "b" }],
    });
    document.body.append(host);
    await host.updateComplete;
    expect(entries()).toEqual([["plan", "a"]]);
    host.shadowRoot!.querySelectorAll("input")[1].click();
    await host.updateComplete;
    expect(entries()).toEqual([["plan", "b"]]);
    host.formResetCallback();
    expect(entries()).toEqual([["plan", "a"]]);
  });
});
