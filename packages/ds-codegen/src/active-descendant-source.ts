import type { ComponentIR, KeyboardActionIR } from "./ir.js";

/** Lower an input-owned keyboard cursor into DOM operations shared by web backends. */
export function activeDescendantBody(ir: ComponentIR, actions: KeyboardActionIR[]): string[] {
  const item = ir.parts.find(p => p.details?.focusable === "roving");
  if (!item?.details?.aria?.role) throw new Error("Active descendant navigation requires an option part.");
  const selector = JSON.stringify("." + ir.classRecipe.base + "__" + item.name + '[role="' + item.details?.aria?.role + '"]');
  const wrap = ir.behavior.focus?.wrap === true;
  const cases = actions.map(a => {
    const index = a.op === "active-next" ? (wrap ? "(current + 1) % items.length" : "Math.min(current + 1, items.length - 1)")
      : a.op === "active-prev" ? (wrap ? "(current <= 0 ? items.length : current) - 1" : "current < 0 ? items.length - 1 : Math.max(0, current - 1)")
        : a.op === "active-first" ? "0" : "items.length - 1";
    return a.op === "active-select"
      ? `case ${JSON.stringify(a.key)}: if (current >= 0) { event.preventDefault(); items[current].click(); } return;`
      : `case ${JSON.stringify(a.key)}: index = ${index}; break;`;
  });
  return [
    `if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || ![${actions.map(a => JSON.stringify(a.key)).join(", ")}].includes(event.key)) return;`,
    `const input = event.currentTarget as HTMLElement & { fsdsCursorObserver?: MutationObserver };`,
    `if (input.getAttribute("aria-disabled") === "true" || input.hasAttribute("disabled")) return;`,
    `const root = input.getRootNode() as Document | ShadowRoot;`,
    `const listId = input.getAttribute("aria-controls");`,
    `const list = listId ? root.getElementById(listId) : null;`,
    `if (!list) { input.fsdsCursorObserver?.disconnect(); input.removeAttribute("aria-activedescendant"); return; }`,
    `const candidates: HTMLElement[] = [];`,
    `const visit = (node: Element): void => {`,
    `  if (node.matches(${selector})) candidates.push(node as HTMLElement);`,
    `  if (node instanceof HTMLSlotElement) { for (const child of node.assignedElements({ flatten: true })) visit(child); }`,
    `  for (const child of node.children) visit(child);`,
    `  if (node.shadowRoot) for (const child of node.shadowRoot.children) visit(child);`,
    `};`,
    `visit(list);`,
    `const enabled = (item: HTMLElement): boolean => {`,
    `  for (let node: Element | null = item; node;) {`,
    `    if (node.matches('[hidden], [inert], [aria-disabled="true"], [disabled]')) return false;`,
    `    const owner: Node = node.getRootNode();`,
    `    node = node.parentElement ?? (owner instanceof ShadowRoot ? owner.host : null);`,
    `  }`,
    `  const style = getComputedStyle(item);`,
    `  if (style.visibility === "hidden" || style.visibility === "collapse") return false;`,
    `  return item.getClientRects().length > 0 || (style.display === "contents" && Array.from(item.shadowRoot?.children ?? []).some(child => child.getClientRects().length > 0));`,
    `};`,
    `const items = candidates.filter((item, i) => candidates.indexOf(item) === i && enabled(item));`,
    `const oldId = input.getAttribute("aria-activedescendant");`,
    // Cross-root ARIA element reflection clears the serialized ID. Empty
    // attributes must never select an unrelated option without an ID.
    `const reflected = (input as HTMLElement & { ariaActiveDescendantElement?: Element | null }).ariaActiveDescendantElement;`,
    `const current = items.findIndex(item => reflected ? item === reflected : !!oldId && item.id === oldId);`,
    `if (current < 0) { input.fsdsCursorObserver?.disconnect(); input.removeAttribute("aria-activedescendant"); }`,
    `if (!items.length) { input.removeAttribute("aria-activedescendant"); return; }`,
    `let index = current;`,
    `switch (event.key) { ${cases.join(" ")} default: return; }`,
    `event.preventDefault();`,
    `const next = items[index];`,
    `if (!next.id) {`,
    `  let suffix = candidates.indexOf(next);`,
    `  const itemRoot = next.getRootNode() as Document | ShadowRoot;`,
    `  while (itemRoot.getElementById?.(list.id + "-option-" + suffix) || root.getElementById(list.id + "-option-" + suffix) || candidates.some(item => item.id === list.id + "-option-" + suffix)) suffix++;`,
    `  next.id = list.id + "-option-" + suffix;`,
    `}`,
    `input.fsdsCursorObserver?.disconnect();`,
    `input.setAttribute("aria-activedescendant", next.id);`,
    `if (next.getRootNode() !== input.getRootNode() && "ariaActiveDescendantElement" in input) (input as HTMLElement & { ariaActiveDescendantElement: Element | null }).ariaActiveDescendantElement = next;`,
    `const activeId = next.id;`,
    `const observer = new MutationObserver(() => {`,
    `  candidates.length = 0;`,
    `  visit(list);`,
    `  if (next.id === activeId && list.isConnected && candidates.includes(next) && enabled(next)) return;`,
    `  observer.disconnect();`,
    `  input.removeAttribute("aria-activedescendant");`,
    `  delete input.fsdsCursorObserver;`,
    `});`,
    `const observe = (node: Node) => observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-disabled", "disabled", "hidden", "inert", "class", "id", "role", "slot", "style"] });`,
    `observe(list.parentElement ?? list);`,
    `if (root instanceof ShadowRoot) observe(root.host);`,
    `input.fsdsCursorObserver = observer;`,
    `next.scrollIntoView?.({ block: "nearest", inline: "nearest" });`,
  ];
}
