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
    `const input = event.currentTarget as HTMLElement;`,
    `if (input.getAttribute("aria-disabled") === "true" || input.hasAttribute("disabled")) return;`,
    `const root = input.getRootNode() as Document | ShadowRoot;`,
    `const listId = input.getAttribute("aria-controls");`,
    `const list = listId ? root.getElementById(listId) : null;`,
    `if (!list) { input.removeAttribute("aria-activedescendant"); return; }`,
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
    `  return item.getClientRects().length > 0 || (getComputedStyle(item).display === "contents" && Array.from(item.shadowRoot?.children ?? []).some(child => child.getClientRects().length > 0));`,
    `};`,
    `const items = candidates.filter((item, i) => candidates.indexOf(item) === i && enabled(item));`,
    `const oldId = input.getAttribute("aria-activedescendant");`,
    `const current = items.findIndex(item => item.id === oldId || item === (input as HTMLElement & { ariaActiveDescendantElement?: Element | null }).ariaActiveDescendantElement);`,
    `if (current < 0) input.removeAttribute("aria-activedescendant");`,
    `if (!items.length) { input.removeAttribute("aria-activedescendant"); return; }`,
    `let index = current;`,
    `switch (event.key) { ${cases.join(" ")} default: return; }`,
    `event.preventDefault();`,
    `const next = items[index];`,
    `if (!next.id) {`,
    `  let suffix = candidates.indexOf(next);`,
    `  while (root.getElementById(list.id + "-option-" + suffix) || candidates.some(item => item.id === list.id + "-option-" + suffix)) suffix++;`,
    `  next.id = list.id + "-option-" + suffix;`,
    `}`,
    `input.setAttribute("aria-activedescendant", next.id);`,
    `if (next.getRootNode() !== input.getRootNode() && "ariaActiveDescendantElement" in input) (input as HTMLElement & { ariaActiveDescendantElement: Element | null }).ariaActiveDescendantElement = next;`,
  ];
}
