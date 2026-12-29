import type { BindingExpression } from "./ir.js";

/** Contract numeric formatting content, lowered with each backend's prop accessor.
 * Source fact: contract binding; applies by: formatted prop; removable when the
 * contract vocabulary no longer admits callback formatted numeric content.
 */
export function formattedPropRead(
  binding: Extract<BindingExpression, { kind: "prop" }>,
  plain: string,
  read: (name: string) => string,
): string {
  if (!binding.format) return plain;
  const value = read(binding.format.valueProp);
  return `(${value} == null ? '' : (${plain} ? ${plain}(${value}, ${binding.format.maximum}) : '' + ${value}))`;
}
