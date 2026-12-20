import { watchFormReset } from "./watch-form-reset.js";

function bindNativeReset(input: HTMLInputElement | HTMLTextAreaElement, reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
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
  const restoreChecked = () => queueMicrotask(() => {
    if (active && input.isConnected && input instanceof HTMLInputElement && input.type === "checkbox" && read) {
      input.checked = Boolean(read());
    }
  });
  input.addEventListener("change", restoreChecked);
  const subscription = watchFormReset(() => [input], listener);
  return () => {
    active = false;
    subscription.dispose();
    input.removeEventListener("change", restoreChecked);
  };
}

export function createNativeFormReset(reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
  const disposers = new WeakMap<HTMLInputElement, () => void>();
  return {
    mounted(input: HTMLInputElement) { disposers.set(input, bindNativeReset(input, reset, read, getResetTarget)); },
    unmounted(input: HTMLInputElement) { disposers.get(input)?.(); disposers.delete(input); },
  };
}
