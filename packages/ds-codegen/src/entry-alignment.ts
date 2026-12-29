import type { ComponentIR } from "./ir.js";

/** A root that enters from hidden and has a CSS visibility delay. */
export function hasDelayedEntry(ir: ComponentIR): boolean {
  const node = ir.dom;
  if (!node?.tag || node.componentRef || node.ifProp || node.ifSlot || node.iteration) return false;
  // A single, unconditional native root must own the transition and mount.
  // Other bindings may already own a framework's only root ref.
  if (node.tag === "li" || ir.root.polymorphicTagProp || ir.fieldAssociation ||
      ir.motion.sequence || ir.motion.countdown || ir.formSubmission || ir.surface ||
      node.keyboardAnchor || node.keyboardPanel || node.focusContainer ||
      Object.keys(node.propertyBindings).length) return false;
  const root = ir.cssBlocks.filter(block => block.selector === `.${ir.cssPrefix}`);
  return root.some(block => block.startingStyle && block.declarations.visibility === "hidden") &&
    root.some(block => !block.startingStyle && block.declarations["transition-property"] === "visibility" &&
      block.declarations["transition-delay"] !== undefined);
}

/**
 * CSS owns the resolved delay including design overrides. When a mount occurs
 * late in a frame the document timeline can predate the element's insertion.
 * Align just the pending entry transition. Leave running transitions alone
 * during hydration, and never acquire a timer or retain a detached element.
 */
export function entryAlignmentSource(ir: ComponentIR): string {
  if (!hasDelayedEntry(ir)) return "";
  return `

function fsdsAlignEntry(root: Element | null): void {
  const view = root?.ownerDocument.defaultView;
  if (!view || !root?.isConnected || typeof root.getAnimations !== "function") return;
  const mounted = view.performance.now();
  for (const animation of root.getAnimations()) {
    if ("transitionProperty" in animation && animation.transitionProperty === "visibility" &&
        animation.timeline === root.ownerDocument.timeline && animation.startTime === null &&
        animation.pending && animation.playState === "running" &&
        (animation.effect?.getTiming().delay ?? 0) > 0) {
      animation.startTime = mounted;
    }
  }
}`;
}
