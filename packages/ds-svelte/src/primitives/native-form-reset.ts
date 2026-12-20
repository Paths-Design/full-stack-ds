import { watchFormReset } from "./watch-form-reset.js";

function bindNativeReset(input: HTMLInputElement | HTMLTextAreaElement, reset: () => unknown, getResetTarget?: () => unknown) {
  let active = true;
  const listener = (event: Event) => {
    // A shadow-tree event can lose its target after dispatch. Keep the original form.
    const owner = event.target;
    if (input.form !== owner) return;
    if (getResetTarget) {
      const target = getResetTarget();
      if (input instanceof HTMLInputElement && input.type === "checkbox") input.defaultChecked = Boolean(target);
      else if (input instanceof HTMLInputElement && input.type === "radio") input.defaultChecked = input.value === target;
      else input.defaultValue = String(target ?? "");
    }
    const finish = () => {
      if (!active || event.defaultPrevented || !input.isConnected || input.form !== owner) return;
      const value = reset();
      if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
      else if (input instanceof HTMLInputElement && input.type === "radio") input.checked = input.value === value;
      else input.value = String(value ?? "");
    };
    // A trusted click can reach this microtask while reset is still in capture.
    queueMicrotask(() => {
      if (event.eventPhase === Event.NONE) finish();
      else setTimeout(finish, 0);
    });
  };
  const subscription = watchFormReset(() => [input], listener);
  return () => {
    active = false;
    subscription.dispose();
  };
}

export function createNativeFormReset(reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
  const controls = new WeakSet<HTMLInputElement>();
  const action = (input: HTMLInputElement) => {
    controls.add(input);
    const dispose = bindNativeReset(input, reset, getResetTarget);
    return { destroy() { controls.delete(input); dispose(); } };
  };
  return Object.assign(action, {
    // Compose inside the generated callback, after native checked extraction.
    // Read accepted state at execution time so later edits and resets win.
    requestChange(input: HTMLInputElement, request: () => void) {
      const restore = () => {
        if (controls.has(input) && input.isConnected && read) input.checked = Boolean(read());
      };
      try { request(); } catch (error) { restore(); throw error; }
      queueMicrotask(restore);
    },
  });
}
