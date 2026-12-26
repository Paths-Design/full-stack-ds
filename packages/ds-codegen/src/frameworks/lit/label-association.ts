import type { BindingExpression, DomNodeIR } from "../../ir.js";

/** A native label can resolve its for target only in its own tree.
 * Keep the style box in the shadow root and project a label from light DOM. */
export function externalLabelProjection(
  root: DomNodeIR,
  read: (binding: BindingExpression) => string | null,
): { surface: DomNodeIR; methods: string[] } | undefined {
  if (root.tag !== "label" || !root.bindings.htmlFor) return undefined;
  const { htmlFor, form, ...bindings } = root.bindings;
  if (root.children.length !== 1 || root.children[0]?.tag !== "children" ||
      root.children[0].slotName || Object.keys(bindings).length || Object.keys(root.attrs).length ||
      Object.keys(root.events).length) {
    throw new Error("Native external labels require an unadorned default content slot");
  }
  const target = read(htmlFor);
  const owner = form && read(form);
  if (!target || form && !owner) throw new Error("Unresolved external label binding");
  const methods = [
    "  private nativeLabel?: HTMLLabelElement;",
    "",
    "  private projectLabel(): void {",
    "    let label = this.nativeLabel;",
    "    if (!label || label.parentNode !== this) {",
    "      label = this.ownerDocument.createElement('label');",
    "      this.nativeLabel = label;",
    "      this.append(label);",
    "    }",
    "    // Move caller nodes with their listeners and template markers intact.",
    "    while (label.previousSibling) label.prepend(label.previousSibling);",
    "    while (label.nextSibling) label.append(label.nextSibling);",
    `    const target = ${target};`,
    "    if (label.getAttribute('for') !== (target ?? null)) {",
    "      if (target == null) label.removeAttribute('for');",
    "      else label.htmlFor = target;",
    "      // Firefox caches input.labels across for changes until the child",
    "      // list changes. Invalidate it without disconnecting authored nodes.",
    "      const marker = this.ownerDocument.createComment('');",
    "      label.append(marker);",
    "      marker.remove();",
    "    }",
    ...(form ? [
      `    const owner = ${owner};`,
      "    if (owner == null) label.removeAttribute('form');",
      "    else label.setAttribute('form', owner);",
    ] : []),
    "  }",
    "",
    "  override firstUpdated(): void {",
    "    this.renderRoot.addEventListener('slotchange', () => this.projectLabel());",
    "  }",
    "",
    "  override updated(): void {",
    "    this.projectLabel();",
    "  }",
    "",
  ];
  return { surface: { ...root, tag: "span", bindings }, methods };
}
