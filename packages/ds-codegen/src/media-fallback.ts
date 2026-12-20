import type { ComponentIR, DomNodeIR } from "./ir.js";

/** Each rendered image owns its own source. The current DOM attribute
 * distinguishes failure of the primary from failure of its replacement. */
export function mediaFallbackHelperSource(ir: ComponentIR): string {
  const needsFallback = (node: DomNodeIR): boolean =>
    !!node.mediaFallback || node.children.some(needsFallback);
  if (!ir.dom || !needsFallback(ir.dom)) return "";
  return `

function fsdsImageError(target: EventTarget | null, primary?: string, fallback?: string): void {
  const image = target as HTMLImageElement | null;
  if (!image || !primary || !fallback || primary === fallback || image.getAttribute("src") !== primary) return;
  image.setAttribute("src", fallback);
}`;
}
