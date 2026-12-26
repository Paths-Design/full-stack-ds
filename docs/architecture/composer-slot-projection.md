---
doc_id: ARCH-COMPOSER-SLOT-PROJECTION-001
authority: architecture
status: implemented
title: Composer slot projection
owner: "@darianrosebrook"
updated: 2026-12-26
verified_at_commit: c763bbb4e64713aee7d39ea6b57ce6750d627573
governs:
  - packages/ds-codegen/src/ir.ts
  - packages/ds-contracts/components/**/*.contract.json
---

# Composer slot projection

A slot identifies **where caller content renders**. A relationship identifies
which part owns a name, description, value or action. Test those decisions
separately. A child can appear in the right place and still submit a value
under another control’s name.

## Choose a content owner

Use a named slot for a region the caller composes. Reserve default children
for one unambiguous destination. Keep a required accessible name or localized
control label as a direct string input even when a catalog provider is present.
Do not offer two ways to supply the same region’s content.

| Decision | Contract example | Check at the receiving element |
| --- | --- | --- |
| Name a region and leave one default destination | [Dialog](../../packages/ds-contracts/components/Dialog/Dialog.contract.json) projects title and footer separately from its body children | Give each destination different content. Each appears once in the intended region. |
| Name an action independently of the content | Dialog’s `closeLabel` | The close button has the caller’s accessible name, including with a translated title. |
| Gate a region on state | [Field](../../packages/ds-contracts/components/Field/Field.contract.json) guards the validating indicator with `validating` | Toggle the flag while keeping the supplied content unchanged. |
| Gate on content availability | [Toast](../../packages/ds-contracts/components/Toast/Toast.contract.json) uses `slot:action` | Mount with and without an action. Inspect the action, its wrapper, spacing and tab order separately. |

### Why names matter

The [IR builder](../../packages/ds-codegen/src/ir.ts) checks the names of
slots in the rendered tree against the resolved props, including styled
props. In Svelte,
a snippet and a designed prop share the same props interface and destructuring
scope. A duplicate `label` would have to mean both a value and a function.
The shared check catches that collision before framework emission.

A metadata entry in `slots` is not evidence of a rendered outlet. Toast
names its title in the metadata and renders the title prop. Its action is
a projected slot. The name check also cannot detect repeated outlets.
Give each region a distinct sentinel and check its location and count.

A distinct spelling can still duplicate intent. A `headerContent` prop and
a `header` slot pass a name comparison. Inspect their destinations before
admitting both. A direct string used only to name a button is a different
obligation from caller content rendered inside the panel.

## Follow the outlet across targets

| Target | Caller content reaches the outlet through |
| --- | --- |
| React | A member of the `slots` object |
| Vue | A named template slot |
| Svelte | A snippet prop |
| Angular | Projected content selected by the `slot` attribute |
| Lit | A named slot with assigned light DOM nodes |

A `slot:action` guard must refer to an action outlet in its subtree.
React, Vue, Svelte and Lit use the slot guard on Toast’s action wrapper.
[Angular](../../packages/ds-codegen/src/frameworks/angular/component-source.ts)
projects directly inside the wrapper. The [Toast styles](../../packages/ds-contracts/components/Toast/Toast.styles.json)
hide an empty action. Field’s `validating` guard instead follows an
ordinary state input across the Web targets.

To check the effect in Toast, measure the row with the action omitted.
Temporarily remove the empty wrapper in a test and compare the row, then
restore the wrapper and disable just the `:empty` display rule. A flex
item with zero width can still add a gap. Check the order of actual tab
stops at the body portal, including controls outside the original mount.

Emptiness and absence have different effects. An empty wrapper can still
occupy a grid track, add a gap or supply an ID. In Angular, inspect the
compiled projection and the rendered wrapper separately. For Lit, inspect
assigned nodes as well as the shadow tree. The
[named-slot tests](../../packages/ds-codegen/src/frameworks/named-slots.test.ts)
check generated source. An installed consumer can establish geometry,
focus order and accessible names.

## Test the relationship

Start with a Field, a visible label, one Input in the control slot and plain
help. Replace the help text with a separate checked Checkbox. The label
must still activate the primary input, and the form must submit exactly one
value under the Field name. Editing the secondary control must leave the
primary callback untouched. Then move the Checkbox into the control slot.
Check the label and submission name again, keeping the checked channel
separate from the text channel.

Inspect server markup before hydration where supported. Repeat after
hydration, replacement and reset. A wrapper with a caller ID is a separate
element from its nested input. Verify uniqueness and the actual label
target. A quiet hydration console cannot establish either property.

Use the [family test](../normal-form.md#finding-the-shared-rule) to decide
whether a failure belongs to the contract, normalization, the adapter or
the consumer. See [codegen authority](../codegen-authority.md) for the
ownership boundary and [component layering](./component-layering.md) for
the CSS that determines whether an unfilled wrapper takes space.
