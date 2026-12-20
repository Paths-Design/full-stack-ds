function bindNativeReset(input: HTMLInputElement | HTMLTextAreaElement, reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
  let active = true;
  const root = input.getRootNode();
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
  // A reset inside a different shadow tree does not reach the original root.
  const form = input.form;
  const moved = (event: Event) => {
    if (!event.composedPath().includes(root)) listener(event);
  };
  form?.addEventListener("reset", moved, true);
  root.addEventListener("reset", listener, true);
  return () => {
    active = false;
    root.removeEventListener("reset", listener, true);
    form?.removeEventListener("reset", moved, true);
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
