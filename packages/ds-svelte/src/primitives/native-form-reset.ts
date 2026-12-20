function bindNativeReset(input: HTMLInputElement | HTMLTextAreaElement, reset: () => unknown, getResetTarget?: () => unknown) {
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
  doc.addEventListener("reset", listener, true);
  return () => { active = false; doc.removeEventListener("reset", listener, true); };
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
