import type { ComponentIR } from './ir.js';

/** DOM result projection for consumer-composed option trees. */
export function resultFilterSource(ir: ComponentIR): string {
  if (!ir.resultFilter) return '';
  return String.raw`
function fsdsFilterResults(input: HTMLElement | null, query: string, enabled: boolean | undefined, predicate: ((value: string, search: string) => number) | undefined, selector: string, valueAttribute: string): () => void {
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
  const observer = new MutationObserver(() => apply());
  const apply = () => {
    if (disposed) return;
    observer.disconnect();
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
      const value = item.getAttribute(valueAttribute) ?? item.textContent ?? '';
      const include = enabled === false || !query.trim() || (predicate ? predicate(value, query) >= 1 : value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
      if (include) restore(item);
      else {
        if (!owned.has(item) || item.style.getPropertyValue('display') !== 'none') owned.set(item, [item.style.getPropertyValue('display'), item.style.getPropertyPriority('display')]);
        item.style.setProperty('display', 'none', 'important');
      }
    }
    const active = input.getAttribute('aria-activedescendant');
    if (active && Array.from(owned.keys()).some(item => item.id === active)) input.removeAttribute('aria-activedescendant');
    for (const node of roots) observer.observe(node, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','role','slot','hidden','style',valueAttribute]});
  };
  const click = (event: Event) => { if (event.composedPath().some(node => node instanceof HTMLElement && owned.has(node))) { event.preventDefault(); event.stopImmediatePropagation(); } };
  list.addEventListener('click',click,true);
  list.addEventListener('slotchange',apply);
  apply();
  return () => { disposed = true; observer.disconnect(); list.removeEventListener('click',click,true); list.removeEventListener('slotchange',apply); for (const item of owned.keys()) restore(item); };
}
`;
}
