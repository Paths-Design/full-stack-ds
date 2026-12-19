import { useEffect, useRef } from "react";

type NativeControl = HTMLInputElement | HTMLTextAreaElement;

/** Bind edited native controls to their current form without firing change callbacks. */
export function useNativeFormReset(reset: () => unknown) {
  const active = useRef(true);
  const acceptedReset = useRef(reset);
  acceptedReset.current = reset;
  const controls = useRef(new Set<NativeControl>());
  const documents = useRef(new Map<Document, (event: Event) => void>());
  useEffect(() => { active.current = true; return () => {
    active.current = false;
    for (const [doc, listener] of documents.current) doc.removeEventListener("reset", listener, true);
    documents.current.clear();
    controls.current.clear();
  }; }, []);
  return (control: NativeControl) => {
    controls.current.add(control);
    const doc = control.ownerDocument;
    if (documents.current.has(doc)) return;
    const listener = (event: Event) => {
      if (![...controls.current].some(input => input.form === event.target)) return;
      queueMicrotask(() => {
        if (event.defaultPrevented || !active.current) return;
        const value = acceptedReset.current();
        for (const input of controls.current) {
          if (!input.isConnected || input.form !== event.target) continue;
          if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
          else if (input instanceof HTMLInputElement && input.type === "radio") {
            for (const peer of Array.from(input.form?.elements ?? [])) {
              if (peer instanceof HTMLInputElement && peer.type === "radio" && peer.name === input.name) peer.checked = peer.value === value;
            }
          } else input.value = String(value ?? "");
        }
      });
    };
    documents.current.set(doc, listener);
    doc.addEventListener("reset", listener, true);
  };
}
