---
doc_id: ARCH-COMPONENT-LAYERING-001
authority: architecture
status: implemented
title: Component Layering — .css is structure, .tokens.css is resolution
owner: "@darianrosebrook"
updated: 2026-12-28
verified_at_commit: ea911f06f51518b848a5dba28965fb9a3548d58f
governs:
  - packages/ds-codegen/src/ir.ts
  - packages/ds-codegen/src/css.ts
  - packages/ds-codegen/src/validation/styles.ts
  - packages/ds-contracts/components/**/*.styles.json
  - packages/ds-contracts/components/**/*.tokens.json
---

# Component layering

Start with a change a consumer can see. If the primary Button should darken
on hover, find the element that receives hover, the declaration that paints
it and the slot that supplies the color. A variant can change that slot
without changing how hover works. A size can change several dimensions and
also supply different slot values.

## Follow one declaration

The [style sidecar](../../packages/ds-contracts/components/Button/Button.styles.json)
groups declarations by selector. The [IR](../../packages/ds-codegen/src/ir.ts)
expands the key, resolves style values and supplies the appropriate guards.
For ordinary style blocks, the [CSS emitter](../../packages/ds-codegen/src/css.ts)
splits the lowered rules **by declaration**. Inspect both outputs for a
selector.

| Declaration | Destination | Example |
| --- | --- | --- |
| Ordinary property, including a `var()` read | [Button.css](../../packages/ds-react/src/components/Button/Button.css) in `components.defaults` | The hover rule sets the background. The small modifier sets padding and minimum height. |
| CSS custom property definition | [Button.tokens.css](../../packages/ds-react/src/components/Button/Button.tokens.css) in `components` | The primary modifier supplies hover color. The small modifier supplies local values. |

A dotted slot key in a style block can change the resolution of an existing
slot in that scope. A property such as `background-color` consumes a value.
Follow the lowered declaration through `renderStyleBlock` and
`filterGroupedBlock` when the source spelling is ambiguous. An empty
generated token block can be correct when there are no declarations to
emit. A portal can require a declaration at `:root` so detached parts
can reach it. Check the actual destination and its ancestors.

Two details matter when reading the result.

- Box-model defaults can become fallbacks at the consuming property
  before the split. A size-specific padding value can therefore appear
  inside a property read. Inspect the edge that actually changes.
- `@starting-style` follows a separate formatting path. For
  [Accordion](../../packages/ds-contracts/components/Accordion/Accordion.styles.json),
  the opening content starts at zero opacity and zero grid track size.
  Use ordinary property values for that entry state. Keep design bindings
  on the resting rule. A custom property in the entry block can also enter
  the ordinary slot output, so the at-rule alone cannot confine it to entry.

## When to share a state rule

For Button, the enabled hover rule reads
`--fsds-button-design-hover-background-fill` with
`--fsds-button-color-background-hover` as a fallback. A primary variant can
set the latter alongside the rest color. Give the hover slot a distinctive
value and move the pointer on and off. Check the actual fill in both states.
Repeat with a direct design override and after clearing it. Disable the
button and check that the guarded hover rule stops applying.

Share that read when only the value changes. Keep a compound selector when
both conditions determine the result. In
[Switch](../../packages/ds-contracts/components/Switch/Switch.styles.json)
the root carries the size, the native input carries the checked state and
the thumb moves. The small and large checked rules have different travel.
Compare the thumb's measured displacement on toggle at each size. In
[Checkbox](../../packages/ds-contracts/components/Checkbox/Checkbox.styles.json)
the checked input also determines styling, but its indicator has a different
job. Sharing a way to select the state does not imply shared geometry.

Use the [state selector guide](../specifications/states-to-css.md) to
identify the subject before adding a modifier. A property can have several
reads when the conditions differ. To justify another read, show a case
where changing only the existing slot would affect the wrong part or state.

## Author a variant

1. Verify the public option and its rendered class or attribute in the
   contract. Pick a sibling that must keep its current behavior.
2. In the [token sidecar](../../packages/ds-contracts/components/Button/Button.tokens.json),
   declare only the slots the component uses. In the style sidecar, bind
   the property or supply a scoped value. Keep interaction semantics with
   the contract. A color rule cannot prevent activation.
3. Run `pnpm run tokens:build`, `pnpm run generate:check` and regenerate
   through [the governed workflow](../CONTRIBUTING.md). Inspect the selector
   and declarations in both files. Check `pnpm run audit:dead-slots`,
   `pnpm run audit:carrier-reachability` and `pnpm run audit:variant-realization`.
4. Mount a consumer with the shipped styles. Change the option through the
   public API, observe the property on the receiving element and switch
   back. Verify the sibling. A class and a custom property on the root can
   both be present while a descendant still uses a different value.

## Choose the override scope

- **Instance** — use an exposed design address on the intended instance.
  Check that a neighboring instance stays unchanged. Remove the declaration
  to restore inheritance. For geometry, follow the
  [box-model rules](design/box-model-primitive.md) through the edge or size
  read that wins.
- **Brand** — use a semantic override for every reader of that role, or
  a component override for a single component decision. A local default
  on a descendant can hide a value inherited from its ancestor. The
  [token guide](tokens-architecture.md#component-scoped-brand-overrides)
  distinguishes component defaults from inherited design overrides.
- **Density** — follow the referenced spacing token into the consuming
  property. Toggle `data-density` on a containing element and measure a
  reader and a control outside that scope. An independent literal can
  leave a property unchanged.

Document layer order applies within its cascade context. Lit also uses
[inline shadow styles](../../packages/ds-codegen/src/css.ts) with
[local token fallbacks](../../packages/ds-codegen/src/lit-token-fallbacks.ts).
Inspect the host, inherited variables and internal element. Matching
external files alone cannot establish the result inside a shadow tree.
