---
doc_id: SPEC-STATES-TO-CSS-001
authority: spec
status: active
title: "Contract states → CSS selectors"
owner: "@darianrosebrook"
updated: 2026-12-28
verified_at_commit: ea911f06f51518b848a5dba28965fb9a3548d58f
governs:
  - packages/ds-codegen/src/ir.ts
  - packages/ds-codegen/src/css.ts
  - packages/ds-codegen/src/states-to-css.test.ts
---

# Contract states and CSS selectors

The [contract schema](../../packages/ds-contracts/component.contract.schema.json)
describes state as dimensions. Values on separate axes can occur together.
An input can be invalid and have keyboard focus at the same time. A declaration
in `states.dimensions` alone creates neither a selector nor a runtime state.

When a selector reads a bound range attribute, the order in which an
adapter forwards host attributes can change both paint and accessibility.
For example, Progress uses the absence of `aria-valuenow` to select its
indeterminate appearance. The [DOM node IR](../../packages/ds-codegen/src/ir.ts)
records the attributes owned by a bound range. An adapter that forwards
native attributes must preserve these bindings even if a spread includes
an undefined value. Check zero, an intermediate value and an omitted value
on the installed component. Compare its accessible name, value, visible
text and animation with and without the conflicting spread.

Trace three decisions for each observable state.

1. **Who owns it?** A browser can track focus on a native input. A component
   can receive validation state from its caller. Check the part that carries
   the class, attribute or native property after the transition.
2. **Which element changes appearance?** The native input can own the
   checked state while a sibling thumb moves. Choose a selector in the
   component’s `.styles.json` that reaches the intended part.
3. **Which declaration changes?** Supply the property read or the scoped
   slot definition at that selector. The [layering rules](../architecture/component-layering.md)
   separate declarations by kind.

## Mapping

[`computeCssBlocks` and `expandStylesKey`](../../packages/ds-codegen/src/ir.ts)
lower style sidecar keys. These examples use `x` as a component prefix.
The table describes selector expansion before interaction suppression.

| Style key | Selector or rule |
| --- | --- |
| `root` | `.x` |
| `hover`, `active`, `visited`, `focus-within` | Corresponding root pseudo-class |
| `focus`, `focus-visible` | `.x:focus-visible` |
| `disabled` | Host-specific disabled selector when supplied, otherwise `.x:disabled` |
| `read-only`, `checked`, `indeterminate` | Corresponding root pseudo-class |
| `expanded`, `pressed`, `selected` | Corresponding true-valued ARIA attribute, such as `.x[aria-expanded="true"]` |
| `--invalid` | `.x--invalid` |
| `thumb` or `__thumb` | `.x__thumb` for an ordinary part |
| `[data-state="open"]` | `.x[data-state="open"]` |

The aliases are defined by `DERIVABLE_STATE_TO_PSEUDO`. Explicit
pseudo-classes, attribute selectors and compound selectors have their own
grammar. A bare key with no matching alias normally takes the anatomy
path. Writing `invalid` where a modifier is intended can target
`.x__invalid`. Verify that the contract admits the selector and the
renderer supplies its subject. Portal content and marked surface parts
can use different selectors to follow their rendered location.

## Choose the subject

- [Button](../../packages/ds-contracts/components/Button/Button.styles.json)
  uses a hover read. The [emitted selector](../../packages/ds-react/src/components/Button/Button.css)
  includes `:not(:disabled)`. Check enabled hover and hover after disabling
  the same button. The selector suppresses styling. Activation is a separate
  interaction check.
- [Input](../../packages/ds-contracts/components/Input/Input.styles.json)
  combines validation and keyboard focus. Check the invalid class on the
  input, then compare border and outline with keyboard focus, after blur
  and when disabled.
- [Switch](../../packages/ds-contracts/components/Switch/Switch.styles.json)
  uses a checked descendant to select the thumb. The root wrapper cannot
  acquire a native input’s checked state. Test the small and large variants
  by toggling the input and measuring the thumb after motion settles.

Use [the selector tests](../../packages/ds-codegen/src/states-to-css.test.ts)
for key expansion and `pnpm run generate:check` for contract validation.
Run `pnpm run audit:pseudo-state` and `pnpm run audit:state-suppression`
to check the corresponding source obligations. For a runtime claim, mount
the installed package, change the state through the public API or a real
user action and compare the computed result with an excluded case.
In Lit, inspect the element in the relevant shadow root.
