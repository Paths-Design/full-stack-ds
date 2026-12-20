import { useEffect, useRef } from "react";

type NativeControl = HTMLInputElement | HTMLTextAreaElement;

/** Bind edited native controls to their current form without firing change callbacks. */
export function useNativeFormReset(reset: () => unknown, getResetTarget?: () => unknown) {
  const active = useRef(true);
  const acceptedReset = useRef(reset);
  acceptedReset.current = reset;
  const targetReader = useRef(getResetTarget);
  targetReader.current = getResetTarget;
  const controls = useRef(new Set<NativeControl>());
  const roots = useRef(new Map<Node, (event: Event) => void>());
  useEffect(() => {
    const subscriptions = roots.current;
    const observed = controls.current;
    active.current = true;
    return () => {
      active.current = false;
      for (const [root, listener] of subscriptions) root.removeEventListener("reset", listener, true);
      subscriptions.clear();
      observed.clear();
    };
  }, []);
  const observe = (root: Node) => {
    if (roots.current.has(root)) return;
    const listener = (event: Event) => {
      // A shadow-tree event can lose its target after dispatch. Keep the original form.
      const owner = event.target;
      // The form travels with a relocated subtree. Its root handles the usual case.
      if (root === owner && event.composedPath().some(node =>
        node !== owner && node instanceof Node && roots.current.has(node))) return;
      if (![...controls.current].some(input => input.form === owner)) return;
      if (targetReader.current) {
        const target = targetReader.current();
        for (const input of controls.current) {
          if (input.form !== owner) continue;
          if (input instanceof HTMLInputElement && input.type === "checkbox") input.defaultChecked = Boolean(target);
          else if (input instanceof HTMLInputElement && input.type === "radio") {
            for (const peer of Array.from(input.form?.elements ?? [])) {
              if (peer instanceof HTMLInputElement && peer.type === "radio" && peer.name === input.name) peer.defaultChecked = peer.value === target;
            }
          } else input.defaultValue = String(target ?? "");
        }
      }
      const finish = () => {
        if (event.defaultPrevented || !active.current ||
          ![...controls.current].some(input => input.isConnected && input.form === owner)) return;
        const value = acceptedReset.current();
        for (const input of controls.current) {
          if (!input.isConnected || input.form !== owner) continue;
          if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
          else if (input instanceof HTMLInputElement && input.type === "radio") {
            for (const peer of Array.from(input.form?.elements ?? [])) {
              if (peer instanceof HTMLInputElement && peer.type === "radio" && peer.name === input.name) peer.checked = peer.value === value;
            }
          } else input.value = String(value ?? "");
        }
      };
      // A trusted click can reach this microtask while reset is still in capture.
      queueMicrotask(() => {
        if (event.eventPhase === Event.NONE) finish();
        else setTimeout(finish, 0);
      });
    };
    roots.current.set(root, listener);
    root.addEventListener("reset", listener, true);
  };
  return (control: NativeControl) => {
    controls.current.add(control);
    observe(control.getRootNode());
    if (control.form) observe(control.form);
  };
}
