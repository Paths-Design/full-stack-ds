import { describe, expect, it, vi } from "vitest";
import { createNativeFormReset as vueReset } from "../native-form-reset";
import { createNativeFormReset as svelteReset } from "../../../../ds-svelte/src/primitives/native-form-reset";
import { useControllableState } from "../hooks/useControllableState";
import { ref } from "vue";

describe.each(["vue", "svelte"])("%s native reset", framework => {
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
    let dispose: () => void;
    if (framework === "vue") {
      const directive = vueReset(reset, undefined, target);
      directive.mounted(input);
      dispose = () => directive.unmounted(input);
    } else dispose = svelteReset(reset, undefined, target)(input).destroy;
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
  it("tracks form movement and cancellation and removes its listener", async () => {
    const one = document.createElement("form"), two = document.createElement("form");
    const input = document.createElement("input");
    document.body.append(one,two); one.append(input);
    const reset = vi.fn(() => "initial");
    let destroy: () => void;
    if (framework === "vue") {
      const directive = vueReset(reset); directive.mounted(input); destroy = () => directive.unmounted(input);
    } else destroy = svelteReset(reset)(input).destroy;
    two.append(input);
    one.dispatchEvent(new Event("reset", { cancelable: true })); await Promise.resolve();
    expect(reset).not.toHaveBeenCalled();
    two.addEventListener("reset", event => event.preventDefault(), { once: true });
    two.dispatchEvent(new Event("reset", { cancelable: true })); await Promise.resolve();
    expect(reset).not.toHaveBeenCalled();
    two.dispatchEvent(new Event("reset", { cancelable: true })); await Promise.resolve();
    expect(input.value).toBe("initial"); expect(reset).toHaveBeenCalledTimes(1);
    destroy();
    two.dispatchEvent(new Event("reset", { cancelable: true })); await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    one.remove(); two.remove();
  });
});

describe("Vue controllable state reset", () => {
  it("resets uncontrolled state without notifying the parent", () => {
    const onChange = vi.fn(), state = useControllableState({ defaultValue: "initial", onChange });
    state.set("edited"); expect(state.getResetTarget()).toBe("initial"); expect(state.value.value).toBe("edited"); expect(state.reset()).toBe("initial"); expect(state.value.value).toBe("initial");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("preserves the current controlled value", () => {
    const value = ref("accepted"), onChange = vi.fn(), state = useControllableState({ controlled: () => value.value, defaultValue: "initial", onChange });
    state.set("refused"); expect(state.reset()).toBe("accepted"); value.value = "updated";
    expect(state.reset()).toBe("updated"); expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe.each(["vue", "svelte"])("%s accepted native checkbox state", framework => {
  it("restores refusal and observes later acceptance", async () => {
    const input = document.createElement("input"); input.type = "checkbox"; document.body.append(input);
    let accepted = false;
    const reset = vi.fn(() => accepted);
    let destroy: () => void;
    let change = () => input.dispatchEvent(new Event("change"));
    if (framework === "vue") {
      const directive = vueReset(reset, () => accepted); directive.mounted(input); destroy = () => directive.unmounted(input);
    } else { const action = svelteReset(reset, () => accepted); destroy = action(input).destroy; change = () => { action.requestChange(input, () => {}); return true; }; }
    input.checked = true; change(); await new Promise(resolve => setTimeout(resolve, 0));
    expect(input.checked).toBe(false); expect(reset).not.toHaveBeenCalled();
    accepted = true; input.checked = false; change(); await new Promise(resolve => setTimeout(resolve, 0));
    expect(input.checked).toBe(true);
    destroy(); input.remove();
  });
});


describe.each(["vue", "svelte"])("%s synchronous reset defaults", framework => {
  it.each(["document", "shadow"])("prepares native defaults without committing a canceled reset in %s", async location => {
    const form = document.createElement("form"), input = document.createElement("input");
    input.name = "value";
    const host = document.createElement("div");
    document.body.append(host);
    const root = location === "shadow" ? host.attachShadow({ mode: "open" }) : host;
    root.append(form); form.append(input);
    input.value = "edited"; input.defaultValue = "edited";
    const reset = vi.fn(() => "initial"), target = vi.fn(() => "initial");
    let destroy: () => void;
    if (framework === "vue") { const directive = vueReset(reset, undefined, target); directive.mounted(input); destroy = () => directive.unmounted(input); }
    else destroy = svelteReset(reset, undefined, target)(input).destroy;
    form.addEventListener("reset", event => event.preventDefault(), { once: true });
    form.reset(); expect(input.value).toBe("edited"); await Promise.resolve();
    expect(reset).not.toHaveBeenCalled();
    form.reset(); expect(new FormData(form).get("value")).toBe("initial");
    expect(reset).not.toHaveBeenCalled(); await Promise.resolve(); expect(reset).toHaveBeenCalledTimes(1);
    destroy(); form.reset(); await Promise.resolve();
    expect(reset).toHaveBeenCalledTimes(1);
    host.remove();
  });
});

describe("Svelte composed native checkbox requests", () => {
  it("reads native checked before restoring accepted state and skips stale unmounted writes", async () => {
    const input = document.createElement("input"); input.type = "checkbox"; document.body.append(input);
    let accepted = false;
    const action = svelteReset(() => false, () => accepted), { destroy } = action(input);
    input.checked = true;
    action.requestChange(input, () => { accepted = input.checked; });
    await Promise.resolve(); expect(input.checked).toBe(true);
    action.requestChange(input, () => {}); accepted = false;
    await Promise.resolve(); expect(input.checked).toBe(false);
    input.checked = true;
    action.requestChange(input, () => {}); destroy();
    await Promise.resolve(); expect(input.checked).toBe(true);
    input.remove();
  });
  it("restores accepted checked state before rethrowing callback failures", () => {
    const input = document.createElement("input"); input.type = "checkbox"; document.body.append(input);
    const action = svelteReset(() => false, () => false), { destroy } = action(input);
    input.checked = true;
    expect(() => action.requestChange(input, () => { throw new Error("callback"); })).toThrow("callback");
    expect(input.checked).toBe(false); destroy(); input.remove();
  });
});

describe.each(["vue", "svelte"])("%s native reset after moving the form", framework => {
  it("follows the same form to another shadow root without duplicate or post-disposal notifications", async () => {
    const host = document.createElement("div");
    const form = document.createElement("form");
    const input = document.createElement("input");
    document.body.append(form, host);
    form.append(input);
    const reset = vi.fn(() => "initial");
    const vue = vueReset(reset);
    let dispose: () => void;
    if (framework === "vue") {
      vue.mounted(input);
      dispose = () => vue.unmounted(input);
    } else dispose = svelteReset(reset)(input).destroy;
    try {
      form.reset();
      await Promise.resolve();
      expect(reset).toHaveBeenCalledTimes(1);
      host.attachShadow({ mode: "open" }).append(form);
      input.value = "edited";
      form.addEventListener("reset", event => event.preventDefault(), { once: true });
      form.reset();
      await Promise.resolve();
      expect(input.value).toBe("edited");
      expect(reset).toHaveBeenCalledTimes(1);
      form.reset();
      await Promise.resolve();
      expect(reset).toHaveBeenCalledTimes(2);
      expect(input.value).toBe("initial");
      dispose();
      form.reset();
      await Promise.resolve();
      expect(reset).toHaveBeenCalledTimes(2);
    } finally {
      host.remove();
      form.remove();
    }
  });
});
