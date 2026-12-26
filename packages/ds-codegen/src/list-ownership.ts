import type { ComponentIR, PartIR } from "./ir.js";

/** Only a semantic list item can delegate its root to a native list host.
 * An li used as an option must keep its own role and interaction bindings. */
export function nativeListItemRoot(ir: ComponentIR) {
  const dom = ir.dom;
  if (dom?.tag !== "li" || (ir.root.explicitRole ?? ir.root.implicitRole) !== "listitem" ||
      dom.bindings.role || (dom.attrs.role && dom.attrs.role !== "listitem")) return undefined;
  const list = dom.children.find(child =>
    child.tag === "ul" && child.children.length === 1 && child.children[0]?.tag === "children");
  return { list };
}

/** A projected list item may declare li or opt into the semantic item tag.
 * Generated option rows and interactive parts retain their own behavior. */
export function isProjectedListItem(part: PartIR): boolean {
  const role = part.details?.aria?.role;
  return part.isExplicitSubcomponent === true &&
    (part.nativeTag ?? part.semanticElement) === "li" &&
    !part.details?.interactive && (role === "listitem" || (role === undefined && part.nativeTag === "li"));
}
