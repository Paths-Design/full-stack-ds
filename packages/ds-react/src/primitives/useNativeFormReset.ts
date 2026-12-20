import { useEffect, useRef } from "react";
import { watchFormReset } from "./watch-form-reset";

type NativeControl = HTMLInputElement | HTMLTextAreaElement;

/** Bind edited native controls to their current form without firing change callbacks. */
export function useNativeFormReset(reset: () => unknown, getResetTarget?: () => unknown) {
  const active = useRef(true);
  const acceptedReset = useRef(reset);
  acceptedReset.current = reset;
  const targetReader = useRef(getResetTarget);
  targetReader.current = getResetTarget;
  const controls = useRef(new Set<NativeControl>());
  const subscription = useRef<ReturnType<typeof watchFormReset> | undefined>(undefined);
  useEffect(() => {
    const observed = controls.current;
    active.current = true;
    return () => {
      active.current = false;
      subscription.current?.dispose();
      subscription.current = undefined;
      observed.clear();
    };
  }, []);
  const listener = (event: Event) => {
    // A shadow-tree event can lose its target after dispatch. Keep the original form.
    const owner = event.target;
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
  return (control: NativeControl) => {
    if (controls.current.has(control)) return;
    controls.current.add(control);
    if (subscription.current) subscription.current.refresh();
    else subscription.current = watchFormReset(() => controls.current, listener);
  };
}
