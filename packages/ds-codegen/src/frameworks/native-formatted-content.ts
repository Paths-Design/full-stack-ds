import type { DomNodeIR } from "../ir.js";

/** A passive value host may accept native children in place of web-only formatting. */
export function canHostFormattedValue(root: DomNodeIR, node: DomNodeIR): boolean {
  const format = node.content && "kind" in node.content && node.content.kind === "prop"
    ? node.content.format : undefined;
  const value = root.bindings["aria-valuenow"];
  const max = root.bindings["aria-valuemax"];
  return !!format && root.attrs.role === "progressbar" && root.children.includes(node) &&
    value?.kind === "prop" && value.prop === format.valueProp &&
    max?.kind === "literal" && Number(max.value) === format.maximum &&
    node.tag === "span" && !!node.part && !!node.ifProp && !node.ifNegated && !node.ifSlot &&
    !node.activation && !node.componentRef && !node.iteration && !node.projectedCollection &&
    !node.iconGlyph && !node.nativeTextChannel && !node.nativeRadioChannel &&
    !node.children.length && !node.idRefAttrs.length && !node.generatedIdSlug &&
    !Object.keys(node.events).length && !Object.keys(node.attrs).length &&
    !Object.keys(node.bindings).length && !Object.keys(node.propertyBindings).length;
}
