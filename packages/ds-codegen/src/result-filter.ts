import type { ComponentIR } from './ir.js';

/** DOM result projection for consumer-composed option trees. */
export function resultFilterSource(ir: ComponentIR): string {
  if (!ir.resultFilter) return '';
  return String.raw`
function fsdsFilterResults(input: HTMLElement | null, query: string, enabled: boolean | undefined, predicate: ((value: string, search: string) => number) | undefined, selector: string, valueAttribute: string, readQuery: (() => string) | undefined = undefined, readValue: ((item: HTMLElement) => string | null) | undefined = undefined, itemHost: string | undefined = undefined): () => void {
  if (!input) return () => {};
  const root = input.getRootNode() as ParentNode;
  const list = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(node => node.id === input.getAttribute('aria-controls'));
  if (!list) return () => {};
  const owned = new Map<HTMLElement, [string, string]>();
  let disposed = false;
  const restore = (item: HTMLElement) => {
    const previous = owned.get(item);
    if (!previous) return;
    if (item.style.getPropertyValue('display') === 'none' && item.style.getPropertyPriority('display') === 'important') {
      if (previous[0]) item.style.setProperty('display', previous[0], previous[1]);
      else item.style.removeProperty('display');
    }
    owned.delete(item);
  };
  const nextAncestor = (node: Element): Element | null => node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
  const authoredHidden = (item: Element): boolean => {
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      const hidden = node.getAttribute('hidden');
      if (hidden !== null && hidden.toLowerCase() !== 'until-found') return true;
    }
    return false;
  };
  const observer = new MutationObserver(() => apply());
  const apply = () => {
    if (disposed) return;
    observer.disconnect();
    const acceptedQuery = readQuery ? readQuery() : query;
    const items = new Set<HTMLElement>();
    const roots = new Set<Node>([list]);
    const visit = (node: Element) => {
      if (node.matches(selector)) items.add(node as HTMLElement);
      if (node instanceof HTMLSlotElement) for (const child of node.assignedElements({flatten:true})) { roots.add(child); visit(child); }
      for (const child of node.children) visit(child);
      if (node.shadowRoot) { roots.add(node.shadowRoot); for (const child of node.shadowRoot.children) visit(child); }
    };
    visit(list);
    for (const item of owned.keys()) if (!items.has(item)) restore(item);
    for (const item of items) {
      const value = item.getAttribute(valueAttribute) ?? readValue?.(item) ?? item.textContent ?? '';
      const include = !authoredHidden(item) && (enabled === false || !acceptedQuery.trim() || (predicate ? predicate(value, acceptedQuery) >= 1 : value.toLocaleLowerCase().includes(acceptedQuery.trim().toLocaleLowerCase())));
      if (include) restore(item);
      else {
        if (!owned.has(item) || item.style.getPropertyValue('display') !== 'none' || item.style.getPropertyPriority('display') !== 'important') owned.set(item, [item.style.getPropertyValue('display'), item.style.getPropertyPriority('display')]);
        item.style.setProperty('display', 'none', 'important');
      }
    }
    const active = input.getAttribute('aria-activedescendant');
    if (active && Array.from(owned.keys()).some(item => item.id === active)) input.removeAttribute('aria-activedescendant');
    for (const node of roots) observer.observe(node, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','role','slot','hidden','style',valueAttribute]});
    const ancestors = new Set<Element>();
    for (const item of items) for (let node = nextAncestor(item); node; node = nextAncestor(node)) ancestors.add(node);
    for (const node of ancestors) if (!roots.has(node)) observer.observe(node, {attributes:true,attributeFilter:['hidden']});
  };
  const click = (event: Event) => {
    apply();
    const path = event.composedPath();
    const option = path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(selector));
    // A projected host can itself receive a click without its inner option
    // appearing in the event path. Resolve only a declared item host.
    const host = !option && itemHost && path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(itemHost));
    const item = option ?? (host ? host.querySelector<HTMLElement>(selector) : null);
    if (!item) return;
    const { visibility } = getComputedStyle(item);
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      if (owned.has(item) || visibility === "hidden" || visibility === "collapse" ||
          getComputedStyle(node).display === "none" ||
          node.matches('[aria-disabled="true"], [disabled], [inert]')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
  };
  input.addEventListener('keydown',apply,true);
  list.addEventListener('click',click,true);
  list.addEventListener('slotchange',apply);
  apply();
  return () => { disposed = true; observer.disconnect(); input.removeEventListener('keydown',apply,true); list.removeEventListener('click',click,true); list.removeEventListener('slotchange',apply); for (const item of owned.keys()) restore(item); };
}
`;
}
