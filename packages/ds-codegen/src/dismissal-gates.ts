import type { BehaviorIR, NormalizedDismissalTriggerIR } from "./ir.js";

/** The normalized trigger owns gate names; backends supply only prop syntax. */
export function dismissalGateProps(trigger: NormalizedDismissalTriggerIR | undefined): readonly string[] {
  return trigger?.enabledByProps ?? (trigger?.enabledByProp ? [trigger.enabledByProp] : []);
}

export function dismissalGateExpression(
  trigger: NormalizedDismissalTriggerIR | undefined,
  accessor: (prop: string) => string,
): string {
  const fallback = trigger?.defaultEnabled ?? true;
  const gates = dismissalGateProps(trigger);
  return gates.length ? gates.map(prop => `(${accessor(prop)} ?? ${fallback})`).join(" && ") : String(fallback);
}

/**
 * A part owns its own Escape or overlay click. The anchor primitive also
 * observes outside pointers, so selecting it requires an outside trigger.
 */
export function documentDismissalPlan(behavior: BehaviorIR) {
  const triggers = behavior.normalizedDismissalTriggers;
  const escape = triggers.find(t => t.event === "escape" && !t.targetPart);
  const hasOutsideClickTrigger = triggers.some(t => t.event === "outsideClick");
  const useAnchor = hasOutsideClickTrigger &&
    behavior.focus?.strategy !== "trap" &&
    behavior.normalizedChannels.some(channel => channel.isDisclosureChannel);
  return {
    hasEscapeTrigger: !!escape,
    escapeEnabledByProp: escape?.enabledByProp,
    hasOutsideClickTrigger,
    useAnchor,
    useDismissal: !!escape && !useAnchor,
  };
}

/** All DOM adapters use the same native key event and focus guard. */
export function focusedEscapeBody(setter: string, nativeEvent: "event" | "event.nativeEvent" = "event"): string[] {
  return [
    `if (event.key !== "Escape" || event.defaultPrevented || ${nativeEvent}.isComposing || event.repeat) return;`,
    // A synthetic event can cross a portal into an unrelated DOM branch.
    `if (!event.currentTarget || !${nativeEvent}.composedPath().includes(event.currentTarget)) return;`,
    'const target = event.target;',
    'if (!(target instanceof Element) || target !== (target.getRootNode() as Document | ShadowRoot).activeElement) return;',
    'event.preventDefault();',
    'event.stopPropagation();',
    setter + '(false);',
  ];
}
