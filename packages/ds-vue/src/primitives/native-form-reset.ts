function bindNativeReset(input: HTMLInputElement | HTMLTextAreaElement, reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
  let active = true;
  const doc = input.ownerDocument;
  const listener = (event: Event) => {
    if (input.form !== event.target) return;
    if (getResetTarget) {
      const target = getResetTarget();
      if (input instanceof HTMLInputElement && input.type === "checkbox") input.defaultChecked = Boolean(target);
      else if (input instanceof HTMLInputElement && input.type === "radio") input.defaultChecked = input.value === target;
      else input.defaultValue = String(target ?? "");
    }
    queueMicrotask(() => {
      if (!active || event.defaultPrevented || !input.isConnected || input.form !== event.target) return;
      const value = reset();
      if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
      else if (input instanceof HTMLInputElement && input.type === "radio") input.checked = input.value === value;
      else input.value = String(value ?? "");
    });
  };
  const restoreChecked = () => queueMicrotask(() => {
    if (active && input.isConnected && input instanceof HTMLInputElement && input.type === "checkbox" && read) {
      input.checked = Boolean(read());
    }
  });
  input.addEventListener("change", restoreChecked);
  doc.addEventListener("reset", listener, true);
  return () => { active = false; doc.removeEventListener("reset", listener, true); input.removeEventListener("change", restoreChecked); };
}

export function createNativeFormReset(reset: () => unknown, read?: () => unknown, getResetTarget?: () => unknown) {
  const disposers = new WeakMap<HTMLInputElement, () => void>();
  return {
    mounted(input: HTMLInputElement) { disposers.set(input, bindNativeReset(input, reset, read, getResetTarget)); },
    unmounted(input: HTMLInputElement) { disposers.get(input)?.(); disposers.delete(input); },
  };
}
