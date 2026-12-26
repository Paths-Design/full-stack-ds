import { afterEach, describe, expect, it, vi } from "vitest";
import type { Component } from "svelte";
import { render } from "@testing-library/svelte";
import OTP from "../OTP.svelte";

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

afterEach(() => {
  document.querySelectorAll("form").forEach(form => form.remove());
});

function mount(props: Record<string, unknown> = {}) {
  const form = document.createElement("form");
  document.body.append(form);
  const onChange = vi.fn(), onComplete = vi.fn();
  const view = render(OTP as unknown as Component<Record<string, unknown>>, {
    target: form,
    props: { label: "Code", fieldLabel: "Digit", name: "code", length: 4, onChange, onComplete, ...props },
  });
  const cells = () => Array.from(form.querySelectorAll<HTMLInputElement>("input"));
  return {
    form, onChange, onComplete, cells,
    rerender: view.rerender,
    shown: () => cells().map(cell => cell.value),
    submitted: () => new FormData(form).getAll("code"),
    async type(index: number, text: string) {
      const cell = cells()[index]!;
      cell.focus();
      cell.value = text;
      cell.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
    },
    async press(index: number, key: string) {
      const cell = cells()[index]!;
      cell.focus();
      cell.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      await settle();
    },
    async paste(index: number, text: string) {
      const cell = cells()[index]!;
      cell.focus();
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
      cell.dispatchEvent(event);
      await settle();
    },
  };
}

describe("OTP — entry", () => {
  it("assembles typed digits, advances focus and completes once when filled", async () => {
    const otp = mount({ length: 3 });
    await otp.type(0, "1");
    expect(document.activeElement).toBe(otp.cells()[1]);
    await otp.type(1, "2");
    expect(otp.onComplete).not.toHaveBeenCalled();
    await otp.type(2, "3");
    expect(otp.onChange.mock.calls).toEqual([["1"], ["12"], ["123"]]);
    expect(otp.onComplete.mock.calls).toEqual([["123"]]);
    expect(otp.shown()).toEqual(["1", "2", "3"]);
    expect(otp.submitted()).toEqual(["123"]);
  });

  it("rejects a letter in numeric mode and accepts it in alphanumeric mode", async () => {
    const numeric = mount();
    await numeric.type(0, "a");
    expect(numeric.onChange).not.toHaveBeenCalled();
    expect(numeric.shown()).toEqual(["", "", "", ""]);

    const alphanumeric = mount({ mode: "alphanumeric" });
    await alphanumeric.type(0, "a");
    expect(alphanumeric.onChange.mock.calls).toEqual([["a"]]);
  });

  it("clears a cell with Backspace, keeps later cells in place and moves back", async () => {
    const otp = mount({ defaultValue: "1234" });
    await otp.press(1, "Backspace");
    expect(otp.onChange.mock.calls).toEqual([["1 34"]]);
    expect(otp.shown()).toEqual(["1", "", "3", "4"]);
    expect(document.activeElement).toBe(otp.cells()[0]);
  });

  it("moves between cells with the arrow keys without editing", async () => {
    const otp = mount({ defaultValue: "12" });
    await otp.press(1, "ArrowRight");
    expect(document.activeElement).toBe(otp.cells()[2]);
    await otp.press(2, "ArrowLeft");
    expect(document.activeElement).toBe(otp.cells()[1]);
    expect(otp.onChange).not.toHaveBeenCalled();
  });

  it("fills from a paste and refuses one that is invalid or too long", async () => {
    const otp = mount();
    await otp.paste(0, "12a4");
    await otp.paste(1, "2345");
    expect(otp.onChange).not.toHaveBeenCalled();
    await otp.paste(0, "1234");
    expect(otp.onChange.mock.calls).toEqual([["1234"]]);
    expect(otp.onComplete.mock.calls).toEqual([["1234"]]);
    expect(otp.shown()).toEqual(["1", "2", "3", "4"]);
  });

  it.each(["readOnly", "disabled"])("restores the accepted digit when %s", async state => {
    const otp = mount({ defaultValue: "12", [state]: true });
    await otp.type(0, "9");
    expect(otp.onChange).not.toHaveBeenCalled();
    expect(otp.shown()).toEqual(["1", "2", "", ""]);
  });
});

describe("OTP — controlled value", () => {
  it("shows and completes an edit only after the owner accepts it", async () => {
    const otp = mount({ length: 2, value: "1" });
    await otp.type(1, "2");
    expect(otp.onChange.mock.calls).toEqual([["12"]]);
    expect(otp.shown()).toEqual(["1", ""]);
    expect(otp.submitted()).toEqual(["1"]);
    expect(otp.onComplete).not.toHaveBeenCalled();
    await otp.rerender({ value: "12" });
    await settle();
    expect(otp.shown()).toEqual(["1", "2"]);
    expect(otp.onComplete.mock.calls).toEqual([["12"]]);
  });

  it("completes through the latest callback when the owner renders again before accepting", async () => {
    const otp = mount({ length: 2, value: "1" });
    const latest = vi.fn();
    await otp.type(1, "2");
    await otp.rerender({ onComplete: latest });
    await settle();
    expect(latest).not.toHaveBeenCalled();
    await otp.rerender({ value: "12" });
    await settle();
    expect(latest.mock.calls).toEqual([["12"]]);
    expect(otp.onComplete).not.toHaveBeenCalled();
  });

  it("does not complete when the owner substitutes another value", async () => {
    const otp = mount({ length: 2, value: "1" });
    await otp.type(1, "2");
    await otp.rerender({ value: "19" });
    await settle();
    expect(otp.shown()).toEqual(["1", "9"]);
    expect(otp.onComplete).not.toHaveBeenCalled();
  });
});

describe("OTP — native form reset", () => {
  it("restores the default in cells and FormData without a change request", async () => {
    const otp = mount({ defaultValue: "12" });
    await otp.type(2, "3");
    expect(otp.submitted()).toEqual(["123"]);
    otp.form.reset();
    expect(otp.submitted()).toEqual(["12"]);
    await settle();
    expect(otp.submitted()).toEqual(["12"]);
    expect(otp.shown()).toEqual(["1", "2", "", ""]);
    expect(otp.onChange.mock.calls).toEqual([["123"]]);
  });

  it("keeps the edit when the reset is canceled", async () => {
    const otp = mount({ defaultValue: "12" });
    await otp.type(2, "3");
    otp.form.addEventListener("reset", event => event.preventDefault(), { once: true });
    otp.form.reset();
    await settle();
    expect(otp.shown()).toEqual(["1", "2", "3", ""]);
    expect(otp.submitted()).toEqual(["123"]);
  });
});
