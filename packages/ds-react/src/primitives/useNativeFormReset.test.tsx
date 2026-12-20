import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useNativeFormReset } from "./useNativeFormReset";
import { useControllableState } from "./hooks/useControllableState";
import { RadioGroup } from "../components/RadioGroup/RadioGroup";

describe("React native form reset", () => {
  it.each([0, 1])("drops destroyed radio options and can reset with %i remaining", async count => {
    const options = [{ value: "a", label: "أول" }, { value: "b", label: "ثاني" }];
    const change = vi.fn();
    const group = (count: number) => <form><RadioGroup name="choice" ariaLabel="اختيار" defaultValue="a"
      onChange={change} options={options.slice(0, count)} /></form>;
    const frame = window.requestAnimationFrame.bind(window);
    const requested = vi.spyOn(window, "requestAnimationFrame");
    const view = render(group(2));
    try {
      const form = view.container.querySelector("form")!;
      const removed = view.getByLabelText("ثاني");
      fireEvent.click(removed);
      expect(new FormData(form).get("choice")).toBe("b");
      view.rerender(group(count));
      expect(removed.isConnected).toBe(false);
      await new Promise<void>(resolve => frame(() => frame(() => resolve())));
      requested.mockClear();
      await new Promise<void>(resolve => frame(() => frame(() => resolve())));
      expect(requested).not.toHaveBeenCalled();
      await act(async () => {
        form.reset();
        expect(new FormData(form).get("choice")).toBe(count ? "a" : null);
      });
      view.rerender(group(2));
      expect(new FormData(form).get("choice")).toBe("a");
      expect(change.mock.calls).toEqual([["b"]]);
    } finally {
      view.unmount();
      requested.mockRestore();
    }
  });
  it.each(["direct", "detached"])("tracks a %s ancestor move across owners and shadow roots until disposal", async mode => {
    const host = document.createElement("div"), other = document.createElement("div");
    document.body.append(host, other);
    const first = document.createElement("form"), next = document.createElement("form");
    host.attachShadow({ mode: "open" }).append(first);
    other.attachShadow({ mode: "open" }).append(next);
    const wrapper = document.createElement("div"), input = document.createElement("input");
    input.name = "entry";
    input.defaultValue = "edited";
    input.value = "edited";
    first.append(wrapper);
    wrapper.append(input);
    const reset = vi.fn(() => "initial"), target = vi.fn(() => "initial");
    const view = renderHook(() => useNativeFormReset(reset, target));
    view.result.current(input);
    const dispose = view.unmount;
    try {
      const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (mode === "detached") {
        wrapper.remove();
        await settle();
      }
      next.append(wrapper);
      await Promise.resolve();
      if (mode === "detached") await settle();
      first.reset();
      next.addEventListener("reset", event => event.preventDefault(), { once: true });
      next.reset();
      await Promise.resolve();
      expect(input.value).toBe("edited");
      expect(reset).not.toHaveBeenCalled();
      next.reset();
      expect(new FormData(next).get("entry")).toBe("initial");
      await Promise.resolve();
      expect(reset).toHaveBeenCalledTimes(1);
      expect(target).toHaveBeenCalledTimes(2);
    } finally {
      wrapper.remove();
      await Promise.resolve();
      dispose();
      first.append(wrapper);
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      first.reset();
      await Promise.resolve();
      host.remove();
      other.remove();
    }
    expect(reset).toHaveBeenCalledTimes(1);
    expect(target).toHaveBeenCalledTimes(2);
  });
  it("observes reset inside a shadow root and detaches on unmount", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    const form = document.createElement("form");
    const input = document.createElement("input");
    shadow.append(form); form.append(input);
    input.name = "inside"; input.defaultValue = "edited"; input.value = "edited";
    const reset = vi.fn(() => "initial");
    const view = renderHook(() => useNativeFormReset(reset, () => "initial"));
    view.result.current(input);
    form.addEventListener("reset", e => e.preventDefault(), { once: true });
    form.reset(); await Promise.resolve();
    expect(new FormData(form).get("inside")).toBe("edited");
    expect(reset).not.toHaveBeenCalled();
    form.reset();
    expect(new FormData(form).get("inside")).toBe("initial");
    await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    view.unmount();
    form.reset(); await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    host.remove();
  });

  it("serializes native defaults synchronously while preserving canceled resets", async () => {
    const onChange = vi.fn();
    function Harness() {
      const [value, set, reset, getResetTarget] = useControllableState({ defaultValue: "initial", onChange });
      const observe = useNativeFormReset(reset, getResetTarget);
      return <form><input name="account" value={value} onChange={event => {
        observe(event.currentTarget); set(event.currentTarget.value);
      }} /></form>;
    }
    const view = render(<Harness />);
    const input = view.container.querySelector("input")!;
    const form = view.container.querySelector("form")!;
    fireEvent.change(input, { target: { value: "edited" } });
    form.addEventListener("reset", event => event.preventDefault(), { once: true });
    act(() => form.reset());
    expect(new FormData(form).get("account")).toBe("edited");
    let immediate: FormDataEntryValue | null = null;
    await act(async () => { form.reset(); immediate = new FormData(form).get("account"); });
    expect(immediate).toBe("initial");
    expect(input.value).toBe("initial");
    expect(onChange).toHaveBeenCalledTimes(1);
    view.unmount();
  });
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
  it("does not reset a control moved during the reset event", async () => {
    const a = document.createElement("form"), b = document.createElement("form"), input = document.createElement("input");
    document.body.append(a,b); a.append(input);
    const reset = vi.fn(() => "initial");
    const { result, unmount } = renderHook(() => useNativeFormReset(reset));
    result.current(input);
    a.addEventListener("reset", () => b.append(input), { once: true });
    await act(async () => { a.dispatchEvent(new Event("reset", { cancelable: true })); });
    expect(reset).not.toHaveBeenCalled();
    unmount(); a.remove(); b.remove();
  });

});

it("follows a relocated form once and detaches on unmount", async () => {
  const host = document.createElement("div");
  const form = document.createElement("form");
  const input = document.createElement("input");
  document.body.append(host, form);
  form.append(input);
  const reset = vi.fn(() => "initial");
  const view = renderHook(() => useNativeFormReset(reset));
  try {
    view.result.current(input);
    form.reset();
    await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    host.attachShadow({ mode: "open" }).append(form);
    input.value = "edited";
    form.reset();
    await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(2);
    expect(input.value).toBe("initial");
    view.unmount();
    form.reset();
    await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(2);
  } finally {
    form.remove();
    host.remove();
  }
});
