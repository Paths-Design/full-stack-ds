import type { LitElement } from "lit";

// String ID references are tree-scoped. Slotted light DOM elements, however,
// are in an ancestor tree of the control and can be referenced directly.
type Association = { labels: Element[]; descriptions: Element[] };
const providers = new WeakMap<Element, (child: Element) => Association | undefined>();
const consumers = new WeakMap<Element, () => HTMLElement | null>();

function assigned(host: LitElement, name: string) {
  return Array.from(host.renderRoot.querySelectorAll("slot"))
    .find(slot => slot.name === name)?.assignedElements() ?? [];
}

export function provideField(host: LitElement, control: string, label: string, descriptions: () => string[]) {
  const controls = () => assigned(host, control);
  const read = (child: Element) => controls().includes(child) ? ({
    labels: assigned(host, label),
    descriptions: descriptions().flatMap(name => assigned(host, name)),
  }) : undefined;
  let previous: Element[] = [];
  const sync = () => {
    const current = controls();
    for (const child of new Set([...previous, ...current])) consumers.get(child)?.();
    previous = current;
  };
  const activate = (event: Event) => {
    if (event.defaultPrevented || !event.composedPath().some(node => node instanceof HTMLSlotElement && node.name === label && node.getRootNode() === host.renderRoot)) return;
    if (event.composedPath().some(node => node instanceof Element && node.matches("a,button,input,select,textarea"))) return;
    const target = controls().map(child => consumers.get(child)?.()).find(Boolean);
    target?.focus();
    if (target instanceof HTMLInputElement && ["checkbox", "radio"].includes(target.type)) target.click();
  };
  host.addController({
    hostConnected() {
      providers.set(host, read);
      host.renderRoot.addEventListener("slotchange", sync);
      host.renderRoot.addEventListener("click", activate);
    },
    hostUpdated: sync,
    hostDisconnected() {
      providers.delete(host);
      host.renderRoot.removeEventListener("slotchange", sync);
      host.renderRoot.removeEventListener("click", activate);
      previous = [];
    },
  });
}

export function consumeField(host: LitElement) {
  let named = false;
  let described = false;
  const sync = () => {
    const target = host.renderRoot.querySelector<HTMLElement>("[data-fsds-field-control]");
    if (!target) return null;
    const root = host.assignedSlot?.getRootNode();
    const owner = root instanceof ShadowRoot ? root.host : null;
    const refs = owner && host.isConnected ? providers.get(owner)?.(host) : undefined;
    if ("ariaLabelledByElements" in target && !target.getAttribute("aria-labelledby")) {
      const labels = host.hasAttribute("aria-labelledby")
        ? host.ariaLabelledByElements
        : target.hasAttribute("aria-label") ? undefined : refs?.labels;
      if (labels?.length || named) target.ariaLabelledByElements = labels?.length ? labels : null;
      named = Boolean(labels?.length);
    }
    if ("ariaDescribedByElements" in target && !target.getAttribute("aria-describedby")) {
      const descriptions = host.hasAttribute("aria-describedby")
        ? host.ariaDescribedByElements
        : refs?.descriptions;
      if (descriptions?.length || described) target.ariaDescribedByElements = descriptions?.length ? descriptions : null;
      described = Boolean(descriptions?.length);
    }
    return target;
  };
  // Caller-provided IDREFs resolve in the host's tree. Observe changes even
  // when a native attribute is not a reactive Lit property.
  let observer: MutationObserver | undefined;
  host.addController({
    hostConnected() {
      consumers.set(host, sync);
      observer = new MutationObserver(sync);
      observer.observe(host, { attributes: true, attributeFilter: ["aria-labelledby", "aria-describedby"] });
      if (host.hasUpdated) sync();
    },
    hostUpdated: sync,
    hostDisconnected() { observer?.disconnect(); consumers.delete(host); sync(); },
  });
}
