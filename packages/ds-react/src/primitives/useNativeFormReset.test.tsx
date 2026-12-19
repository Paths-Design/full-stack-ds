import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useNativeFormReset } from "./useNativeFormReset";
import { useControllableState } from "./hooks/useControllableState";

describe("React native form reset", () => {
  it("resets edited uncontrolled state without another change callback", async () => {
    const onChange = vi.fn();
    const form = document.createElement("form");
    const input = document.createElement("input");
    document.body.append(form); form.append(input);
    const { result, unmount } = renderHook(() => {
      const [value, set, reset] = useControllableState({ defaultValue: "initial", onChange });
      return { value, set, observe: useNativeFormReset(reset) };
    });
    act(() => { result.current.observe(input); result.current.set("edited"); });
    await act(async () => { form.dispatchEvent(new Event("reset", { cancelable: true, bubbles: true })); });
    expect(result.current.value).toBe("initial");
    expect(input.value).toBe("initial");
    expect(onChange).toHaveBeenCalledTimes(1);
    unmount(); form.remove();
  });
  it("respects cancellation, current association and listener teardown", async () => {
    const a = document.createElement("form"), b = document.createElement("form"), input = document.createElement("input");
    document.body.append(a,b); a.append(input);
    const reset = vi.fn(() => "initial");
    const { result, unmount } = renderHook(() => useNativeFormReset(reset));
    result.current(input); b.append(input);
    await act(async () => { a.dispatchEvent(new Event("reset", { cancelable: true })); });
    expect(reset).not.toHaveBeenCalled();
    b.addEventListener("reset", event => event.preventDefault(), { once: true });
    await act(async () => { b.dispatchEvent(new Event("reset", { cancelable: true })); });
    expect(reset).not.toHaveBeenCalled();
    await act(async () => { b.dispatchEvent(new Event("reset", { cancelable: true })); });
    expect(reset).toHaveBeenCalledTimes(1);
    unmount();
    b.dispatchEvent(new Event("reset", { cancelable: true }));
    await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    a.remove(); b.remove();
  });
});
