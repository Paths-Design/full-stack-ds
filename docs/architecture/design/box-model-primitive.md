---
doc_id: ARCH-BOX-MODEL-PRIMITIVE-001
authority: architecture
status: implemented
title: Box-Model Primitive Slot Pool
owner: "@darianrosebrook"
updated: 2026-12-25
verified_at_commit: 8f811343005bd176265acc1a621f06965f79a296
governs:
  - packages/ds-contracts/box-model.primitive.schema.json
  - packages/ds-contracts/primitives/BoxModel.primitive.json
  - packages/ds-codegen/src/box-model.ts
  - packages/ds-codegen/src/cli.ts
  - packages/ds-codegen/src/css.ts
  - packages/ds-codegen/src/ir.ts
---

# Box-model primitive slot pool

The schema owns the closed `box-model.*` vocabulary. The primitive owns conservative defaults for padding, gap, and intrinsic sizing. Component sidecars may override those defaults; morphology profiles supply an intermediate layer. The merge order remains primitive < morphology profile < authored sidecar. The material editor and native token facts retain that normalized surface.

## Web realization

Replaced elements need to preserve HTML sizing hints. Image's authored root
width/height defaults use `revert-layer`, because a literal `auto` overrides its
width/height attributes and selects intrinsic dimensions instead. Shared box
overrides still win in the later box layer, and explicit size variants still
win over root defaults. `e2e/image-media.spec.ts` checks 48px attribute sizing,
box overrides and clearing, and responsive/preset sizing on each web target.

The shared `primitives/box-model.css` stylesheet is emitted once per Web framework package and imported by each generated component stylesheet. Lit embeds the equivalent rules inside its shadow context, where a document stylesheet cannot reach. The preview loader explicitly inlines this dependency when constructing an iframe stylesheet.

Each `[data-fsds-component]` boundary resets the public `--fsds-box-model-*` variables to `initial` using `:where(...)` for zero specificity in light DOM. `initial` here means an unset custom property. It intentionally does **not** assign a universal zero or auto that would mask a component's authored design. Concrete defaults live at the component's consumer sites, including `resolvesTo` fallbacks.

Shared geometry rules target the element carrying `data-fsds-box`. The
component boundary and the rendered box can be the same element. React,
Vue and Svelte place both markers on the root. Svelte’s primitive forwards
both markers. When an Angular or Lit host wraps an inner box, an override
on the host reaches the inner box by inheritance. Lit resets the boundary
with `:host(...)` inside the shadow tree. Angular primitive layout uses
layered CSS so that component and consumer rules can take precedence.

Check the part’s role before deciding which element owns its geometry.
[The list ownership rules](../../../packages/ds-codegen/src/list-ownership.ts)
distinguish a projected item in NavList, Breadcrumbs or NavTree from a
Shuttle option. Both can use `li`. Moving an option’s role to a generic
list-item host would break its association with the listbox.

Identify the element that owns the geometry before moving either marker.
In the [Angular branch example](../../../packages/ds-angular/README.md#navigation-branches),
`li[fsdsNavTree]` is the list item, host and rendered box. Both markers
belong on that element. In the [Lit branch example](../../../packages/ds-lit/README.md#navigation-branches),
the caller supplies the list item. The custom element carries the boundary
and its shadow root contains the box. Apply `--fsds-box-model-padding-inline-start`
to each host, then clear it. Check that exactly one box gains the requested
padding and returns to its initial padding. A marker on a projected child
cannot establish that the parent owns its geometry. See
`packages/ds-codegen/src/frameworks/box-boundary.test.ts`.

Variant, state and part defaults lower to property fallbacks. Public shared
override variables stay local to each boundary so unrelated nested
components retain their own defaults.

Within the existing `components` cascade layer, the shared order is:

```css
@layer primitive, defaults, box, axes, sides;
```

Primitive layout precedes component defaults. Shared whole-box overrides precede axis overrides, which precede individual sides. Each optional control uses `revert-layer` when unset, preserving the preceding layer's value. This gives shorthand padding its normal multi-value meaning while permitting one logical side to be changed independently. Clearing the side restores the shorthand; clearing the shorthand restores the component default.

```css
[data-fsds-component="card"] {
  --fsds-box-model-padding: 20px 30px;
  --fsds-box-model-padding-inline-start: 7px;
}
```

This is ordinary consumer CSS, outside the generated layer. It wins without specificity escalation and does not change an embedded Button's padding. Ancestor-only declarations of shared box variables are intentionally reset at the next component boundary. Use a selector targeting those boundaries for a family-wide override. Component-specific inherited design controls are described in [component design bindings](./component-design-bindings.md).

## Vocabulary and extension

Padding uses logical axes and sides so it follows writing mode. Margin belongs to composition, and border belongs to the separate border design property set; neither is part of this pool. The schema remains the slot enumeration authority. To add a box control, extend the schema and primitive defaults, give it a consumer/default projection in the IR and affected backends, and verify unset, overridden, cleared, and nested behavior. Merely adding a declaration does not make a control usable.

## Authority and evidence

- `box-model.primitive.schema.json` enumerates legal slots and authoring value shapes.
- `primitives/BoxModel.primitive.json` defines defaults; `box-model.ts` merges them and emits shared controls from the same slot enumeration.
- `ir.ts` retains default facts for all backends. `css.ts` places concrete fallbacks at Web consumer sites and removes shared override defaults from every component cascade block. `@starting-style` entry blocks retain transition from-values rather than supplying resting box defaults. Lit applies its public-first component token fallback lowering to those reads inside the entry block.
- `box-model.test.ts` verifies default precedence, schema rejection, non-hoisting, and variant defaults at property consumers.
- `e2e/component-token-consumption.spec.ts` verifies that variant defaults cannot defeat shorthand, axis, and side overrides across Web targets.
- `e2e/design-bindings.spec.ts` checks actual browser shorthand/side behavior, restoration, nested isolation, and consumer precedence without the global semantic stylesheet.
- `e2e/showcase-controls.spec.ts` checks the composed inspector color well and source annotation geometry. Shared Input and Button consumers use scoped box/design overrides; this adoption adds no geometry slots.

Portal surfaces need their own applicable boundary/selector; this does not transport an ancestor's custom properties into a portal. Native emitters project the normalized material facts down to the slots their generated code reads. Shared CSS controls do not imply a native override API, identical behavior on all host elements, or visual correctness for every possible value.

The CLI brand destination validation does not change the box schema, primitive defaults, IR merge or shared reset rules. Component-specific brand variables live in a separate namespace; they do not bypass the public box-control boundary.

Lit keeps consumed component root defaults in private fallback properties so
public brand and host values can inherit into its shadow tree. This projection
excludes the shared box-model namespace. The host reset, inner rendered box,
layer order and property-site box defaults retain the boundary behavior above.
The token lowering tests include shared-box exclusion and corpus boundary checks;
installed Card and Button browser consumers exercise inherited component values
separately from shared box controls.

Motion reconciliation reviewed the declaration-custody and loading-loop changes
since the prior stamp. `webCssBlocks` now also consumes resolved loop facts; the
box default merge, boundary reset, and consumer fallback rules remain unchanged.
The root suite retains the box-model and framework boundary witnesses. Loading
loops do not introduce a geometry resolver or size-sensitive timing policy.

## Carousel motion reconciliation

Carousel keeps the existing box-model normalization and boundary markers. Its viewport width is measured only by the sequence motion controller to scale movement duration; it does not change the shared geometry defaults or override precedence.

## Component token naming reconciliation

The [component naming migration](component-token-naming.md) changes component
addresses and common design-binding coverage. The canonical `box-model.*` pool,
default merge and boundary reset remain the same. The box-model unit checks and
design-binding browser witnesses still establish shorthand/side precedence,
clearing and nested isolation after regeneration.

## Paging composition reconciliation

Pagination extraction and PageNavigator reuse the existing component boundary and box markers. The added paged-set IR and composed-part resolution do not change primitive defaults, morphology precedence, public box slots, or shared reset emission. Corpus box-boundary checks include the new compositions; the admission rail validates their generated sources. This reconciliation adds no new geometry or cross-platform visual claim.

The motion-port addition at the current stamp records decorative part ownership
and repeated ancestry in the IR. It does not change box-model normalization or
Web boundary emission. Native projections read the receiving part's geometry;
the binding supplies elapsed time without defining a new box override API.
The box-model unit suite passed with this IR addition. Native Carousel styling
and rendered progress integration remain separate verification obligations.

## Unity styling projection reconciliation

The CLI's `emitTargetAssets` seam lets a target emit package-level assets after
a full-corpus run; it passes the already-built IRs through and reads no box
facts of its own. The Unity USS projection consumes the same
`NativeStyleRulesIR` facts GPUI reads, in the same primitive < morphology <
sidecar order, and lowers them to physical sides. The box schema, primitive
defaults, IR merge, Web reset and CSS consumer rules are unchanged; the
box-model unit suite is the witness.

## GPUI style reconciliation

The additive `NativeStyleRulesIR` projection reads the existing primitive,
morphology and authored-sidecar defaults in their established order. It does
not change the box schema, public slot pool, Web reset or CSS consumer rules.
GPUI resolves supported lengths and explicit instance overrides in its native
runtime; mounted geometry tests and the inspected gallery cover the admitted
components. This does not establish arbitrary geometry, writing-mode parity
or a shared native box override API. See [the GPUI target](../gpui-target.md).
