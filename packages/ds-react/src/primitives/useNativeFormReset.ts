import { useEffect, useRef } from "react";
import { watchFormReset } from "./watch-form-reset";

type NativeControl = HTMLInputElement | HTMLTextAreaElement;
type ResetOwner = NativeControl | HTMLFieldSetElement;

function writeResetValue(control: ResetOwner, value: unknown, defaults: boolean) {
  const checked = defaults ? "defaultChecked" : "checked";
  if (control instanceof HTMLFieldSetElement) {
    for (const peer of Array.from(control.elements)) {
      if (peer instanceof HTMLInputElement && peer.type === "radio" && peer.form === control.form) {
        peer[checked] = peer.value === value;
      }
    }
  } else if (control instanceof HTMLInputElement && control.type === "checkbox") {
    control[checked] = Boolean(value);
  } else if (control instanceof HTMLInputElement && control.type === "radio") {
    for (const peer of Array.from(control.form?.elements ?? [])) {
      if (peer instanceof HTMLInputElement && peer.type === "radio" && peer.name === control.name) {
        peer[checked] = peer.value === value;
      }
    }
  } else control[defaults ? "defaultValue" : "value"] = String(value ?? "");
}

/** Bind edited native controls to their current form without firing change callbacks. */
export function useNativeFormReset(reset: () => unknown, getResetTarget?: () => unknown) {
  const active = useRef(true);
  const acceptedReset = useRef(reset);
  acceptedReset.current = reset;
  const targetReader = useRef(getResetTarget);
  targetReader.current = getResetTarget;
  const controls = useRef(new Set<ResetOwner>());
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
        writeResetValue(input, target, true);
      }
    }
    const finish = () => {
      if (event.defaultPrevented || !active.current ||
        ![...controls.current].some(input => input.isConnected && input.form === owner)) return;
      const value = acceptedReset.current();
      for (const input of controls.current) {
        if (!input.isConnected || input.form !== owner) continue;
        writeResetValue(input, value, false);
      }
    };
    // A trusted click can reach this microtask while reset is still in capture.
    queueMicrotask(() => {
      if (event.eventPhase === Event.NONE) finish();
      else setTimeout(finish, 0);
    });
  };
  return (control: NativeControl) => {
    // A group outlives any edited option. Retain the fieldset so a removed
    // option is never mistaken for a temporarily detached group.
    const group = control instanceof HTMLInputElement && control.type === "radio" ? control.closest("fieldset") : null;
    const owner = group && group.form === control.form ? group : control;
    if (controls.current.has(owner)) return;
    controls.current.add(owner);
    if (subscription.current) subscription.current.refresh();
    else subscription.current = watchFormReset(() => controls.current, listener);
  };
}
