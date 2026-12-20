import { signal } from "@angular/core";
import { describe, expect, it, jest } from "@jest/globals";
import { createControllableState } from "../hooks/createControllableState";

describe("native form state reset", () => {
  it("silently restores the initial uncontrolled value", () => {
    const onChange = jest.fn();
    const state = createControllableState({ defaultValue: "never", onChange });
    state.set("edited");
    expect(onChange).toHaveBeenCalledTimes(1);
    state.reset();
    expect(state.value()).toBe("never");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("keeps the current controlled value and emits no change", () => {
    const onChange = jest.fn();
    const controlled = signal<string | undefined>("accepted");
    const state = createControllableState({ controlled, defaultValue: "initial", onChange });
    state.set("refused");
    state.reset();
    expect(state.value()).toBe("accepted");
    controlled.set("new");
    state.reset();
    expect(state.value()).toBe("new");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
