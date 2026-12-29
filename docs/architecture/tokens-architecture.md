---
doc_id: ARCH-TOKENS-ARCHITECTURE-001
authority: architecture
status: implemented
title: Design Token Architecture
owner: "@darianrosebrook"
updated: 2026-12-25
verified_at_commit: 665d7a0d38e6c703f94e114e530f69377b7a254e
governs:
  - packages/ds-tokens/src/**/*.tokens.json
  - src/components/properties-panel/**
  - packages/ds-tokens/build/**
  - packages/ds-tokens/generated/tokens.css
  - packages/ds-codegen/src/validation/tokens.ts
  - vite-plugin-fsds-data.ts
---

# Design Token Architecture

The design-token graph supplies shared values. Component contracts select
values, the style sidecars place them and the target determines how they
reach consumers. Start with the receiving property when deciding where to
make a change. This guide covers the authored graph, its published surfaces
and the checks between them.

## What this proves

The design-token graph in `packages/ds-tokens` has these checks and outputs.

1. **A DTCG-1.0-valid source.** Every leaf token is a W3C Design Tokens Community Group spec object (`$type`, `$value`, optional `$description` / `$extensions`). The strict schema in `build/w3c/w3c-schema-strict.json` is the gate; `pnpm -F @fsds/tokens validate` fails loud on any non-spec input.
2. **A single CSS surface for consumers** at `packages/ds-tokens/generated/tokens.css`. One file. Cascade-layered: `@layer core, semantic, components, theme, brand, density;`. Read by `vite-plugin-fsds-data.ts` and shipped to framework preview iframes.
3. **A namespace-prefixed CSS variable surface.** Every emitted custom property is prefixed `--fsds-` (e.g. `--fsds-core-color-palette-neutral-500`). Project-namespaced so two design systems can coexist in the same DOM without collision.
4. **A brand cascade.** Brand identity overrides land at `@layer brand` keyed by `[data-brand="<id>"]` attribute selectors. Adding a brand is one file (`src/brands/<id>.tokens.json`) and a re-build.
5. **A density cascade.** The files in `src/density/` supply overrides in `@layer density` keyed by `[data-density="<id>"]`.
6. **A graph path check.** `validateContractTokens` checks the global references in the normalized component token map against the composed graph during `pnpm run generate:check`.

## What this does NOT prove

Use separate evidence for the graph, the binding and its effect.

- **It does not prove value correctness.** That `semantic.color.foreground.primary` resolves to `#141414` is a design decision, not a system invariant. Color contrast and visual coherence are reviewed separately.
- A schema-valid reference still needs a destination. Run the brand reference check separately. Inspect the declaration and the consuming property when a fallback could mask a missing variable.
- **The global graph does not own component boundaries.** Component-specific design addresses and shared box resets are emitted separately. See [component design bindings](design/component-design-bindings.md) for their current scoping and runtime evidence.
- **It does not prove `$type` correctness across composite alias chains.** A `dimension`-typed token may reference a `string`-typed primitive via `{x.y.z}` and produce a syntactically valid but semantically wrong CSS value. The W3C validator catches direct shape violations; chained type drift would need its own pass.
- A local reference search cannot enumerate consumers of the public CSS or JSON. Review removal and renaming as API changes.

## The authority split

```
Token graph (src/)         declares design intent — primitives, aliases, cascade rules
Build pipeline (build/)     normalizes the graph → CSS surface + composed JSON
Generated surface           consumed by vite plugin → preview iframes
Contracts (ds-contracts/)   reference token paths via `resolvesTo`
Validator (ds-codegen/      proves contracts ↔ graph stay in sync
  validation/tokens.ts)
```

### Token graph owns design intent

The graph should say things like: this color is named `palette.neutral.500` and has the value `#717171`; this dimension is `shape.radius.04 = 16px`; this semantic alias is `color.foreground.primary` and resolves to `core.color.mode.dark`; this composite shadow is `elevation.level.1 = {offsetX: 0, offsetY: 1px, blur: 3px, color: rgba(0,0,0,0.12)}`.

The graph should **not** know: what CSS property a token will be written to (that's contract); which component instances will reference it (that's the contract → component CSS join); how to flatten a composite (that's emission).

### Build pipeline owns normalization + emission

`compose.ts` walks every `src/<category>/<tier>/<subtree>.tokens.json` shard, deep-merges them into one tree, writes `generated/composed.tokens.json` (gitignored intermediate). `global.ts` walks the composed tree and emits cascade-layered CSS via `--fsds-` prefix.

The pipeline is **not** allowed to know: that `Switch.background` needs blue; that `Dialog.scrim` is `color.overlay.scrim`. That mapping is the contract's job. Pipeline emits the graph as-is; contract picks tokens by path.

### Contracts own per-component token selection

The [Button token sidecar](../../packages/ds-contracts/components/Button/Button.tokens.json)
is a flat map. For example, the key `box-model.padding-block-start`
selects `semantic.action.size.medium.padding-block` with a `4px` fallback.
The key names the destination. The global path names the source.
[Button styles](../../packages/ds-contracts/components/Button/Button.styles.json)
specify property reads, scoped values and design bindings. The IR also
accepts platform-specific literals. Use a typed design address when the
consumer must be able to replace a literal.

### What the validator checks

[`validateContractTokens`](../../packages/ds-codegen/src/validation/tokens.ts)
walks the merged `contract.tokens` map and checks nonliteral global
references. Style references, component consumption, design policy and
component brand destinations have separate checks in the
[semantic validation pipeline](../../packages/ds-codegen/src/cli.ts).
A valid global path alone says nothing about which property reads it.

## What each token scope provides

The authority split above says who *owns* each stage of the pipeline. This section
says what each token scope is *for* from the consumer's side — who invokes it, and
therefore what "declared but unreferenced" means in that scope. The two are
different questions, and conflating them produces gates that measure the wrong
thing.

| Scope | Primary consumer | Invoked by | "Declared but unreferenced" means |
|---|---|---|---|
| **base + semantic** (`tokens.css`) | the system | a contract names the path in `resolvesTo` | vocabulary nobody has drawn from yet. Normal. |
| **component-scoped** (`<Name>.tokens.json`) | a property or behavior | a direct or transitive read | an orphan declaration that fails semantic validation |
| **brand-scoped** (`src/brands/<id>.tokens.json`) | the selected brand's consumers | a semantic override or a component address | unused semantic vocabulary is allowed. Component destinations must have real readers. |

Three consequences follow, and each one is a different gate.

### A declaration is vocabulary when it is inert until invoked

Distinguish unused vocabulary from an advertised control with no effect.

- `color.palette.pink.300` with no referrer is a word in the dictionary. Nothing
  observes it until something references it, and then it resolves. Legitimate.
- A public color variant that offers a distinct appearance must reach its
  consuming property. Selecting that variant and observing the same default
  because the selector never matches exposes a broken promise.

The distinguishing test is whether the declaration is **reachable by a consumer
before anyone wires it.** Palette stops are not; props and editor controls are.

### How to check global references

For a vocabulary layer, "how much of it is in use" is not a health signal. The
health signal is the inverse: **every reference must resolve.** An unresolvable
reference silently falls back to its literal, which makes the token layer
decorative for that binding while leaving every other gate green.

This is why the non-negotiable invariant below is stated in the resolvability
direction, and it is the direction the gates run in.

The gates address different questions.

| gate | question | disposition |
|---|---|---|
| `audit:token-resolvability` | does every `var(--fsds-*)` a generated stylesheet reads resolve to a declared name? | **blocking**, two-directional ledger |
| `tokens:check-contrast` | do the curated foreground/background pairs meet WCAG AA? | blocking |
| `tokens:check-brand-refs` | does every `{ref}` in a brand override resolve? | blocking |
| `tokens:check-usage` | how much of the vocabulary is referenced? | **report-only** |

The normal CI and push workflows use the vocabulary usage report. The
separate `tokens:check-usage:gate` compares usage with its baseline.
Neither total reference counts nor a passing resolvability check can show
that a particular component override works. Component consumption has its
own blocking validation.

A dotted token path is lowered to a
CSS custom-property name in more than one place, and if those places disagree,
codegen emits a read of a name the graph never declares. The property then
renders its fallback literal — unreachable by any brand or theme re-point, and
invisible to every other gate, because CSS has no undefined-variable error.

`packages/ds-codegen/src/token-path.ts` is the single authority for that
lowering. Both `tokenSlug` (codegen's emit side) and `tokenPathToCSSVar`
(`packages/ds-tokens/build/core/index.ts`, the declare side) call it, and
`packages/ds-tokens/build/core/token-path.test.ts` fails if either re-inlines a
second one. Namespace inference — deciding that a bare `spacing.size.04` belongs
under `core-` — deliberately stays in the token build: it applies only to
unprefixed paths and its heuristics collide with component slot names.

Token names are kebab-case in emitted CSS regardless of how the source path is
cased, so a `resolvesTo` of `semantic.shape.control.border.defaultWidth` reads
`--fsds-semantic-shape-control-border-default-width` on both sides.

### How to check component slots

Trace the slot to a property or behavior. A chain of references without
a reader cannot give a consumer a working override.

- **Box model.** `renderBoxModelConsumers` in the
  [IR](../../packages/ds-codegen/src/ir.ts) supplies reads for specific
  padding edges, gap and size longhands. Inspect explicit style reads,
  which can supersede defaults. The presence of a shorthand in the pool
  does not give it an automatic reader.
- **Component-local.** Follow the slot through style or behavior references.
  The [consumption check](../../packages/ds-codegen/src/validation/component-token-consumption.ts)
  rejects orphan declarations and cycles. A target emits the declarations
  its own consumers need. A behavior read on one target cannot establish
  CSS editability on another.

A typed design address can also be deliberately unset. Inspect its
`var()` read and fallback in the target before offering an editor control.

### How to check brand overrides

The brand layer's job is identity — hue, type family, radius character, motion
feel. It may legitimately declare a family override, a single token, or a whole
ramp intended for later use. A ramp shipped for later use is unreferenced *by
definition*, so usage-gating this scope contradicts one of its stated purposes.
What the brand layer does owe is resolvability, which `tokens:check-brand-refs`
already enforces. This allowance covers semantic vocabulary. Overrides under
`components.<Name>` must address an existing Web property consumer, including an
unset-by-default design slot; `generate:check` rejects retired names and typos.

Two limits on the brand layer, both incident-derived:

- **A brand specializes exposed design decisions without redefining structure.**
  Component defaults remain complete, so a brand does not need a declaration for
  every component. It may distinguish action radius from menu radius, card
  padding from control padding, or outlined from borderless surfaces through the
  current component token/design-slot interface. Anatomy and behavior stay in
  the contract. [Brand expression](design/brand-expression.md) records the
  application and component examples that exercise this distinction.
- **A brand must not reach past a semantic role into a value another role depends
  on.** Re-pointing `action.background.primary` at the same core token
  `action.background.danger` uses collapses two opposed intents onto one value; the
  cascade makes the brand win and no contrast gate can see it, because both sides
  are individually legible.

### What the absence of an exposed slot restricts

A design slot can expose a literal fallback without introducing a named project token. When a decision has neither an exposed slot nor a public token, the consequences reach several consumers.

1. **What a designer can express in the editor.** The properties panel derives its
   controls from consumed slots and typed design bindings.
2. **What a descriptor can expose.** The [Figma Button descriptor](../../packages/ds-figma-plugin/src/generated/components/Button/Button.figma.json)
   carries `button.design.root.border.style` with the literal default
   `solid`. A typed address can survive without a global token reference.
   This establishes metadata only. Test a live edit and round-trip separately.
3. **What can vary per brand or theme.** A literal with no exposed address requires
   a style contract change before a brand can override it.

## The non-negotiable invariant

A global reference in the component token map must resolve to a
`$value`-bearing leaf of the composed graph. Component-local references
must reach a consumer through their own dependency graph.

1. `pnpm run tokens:validate` checks source shape across
   <!-- token-shard-count -->162 shards.
2. `pnpm run tokens:build:check` rebuilds the graph and compares both
   committed outputs. Run the token build before contract validation in
   a fresh checkout.
3. `pnpm run generate:check` checks contract references and consumption.
   Run `pnpm run audit:dead-slots` for emitted component CSS.
4. `pnpm run tokens:check-brand-refs` validates brand value references.
   A bad reference and a bad component destination are different errors.

## The editor wire-honesty rule

> **A properties-panel control is offered only for a slot the committed generated CSS provably reads.**

An override is live when it reaches a real property through the CSS dependency graph. Component declarations without a property or behavior consumer fail validation; semantic vocabulary may remain unused. The [component consumption contract](design/component-token-consumption.md) governs retirement and target-specific projection.

- **Proof source:** generated React CSS and the imported shared box stylesheet, parsed into property roots and declaration dependencies. Disconnected aliases, comments, and quoted strings do not count.
- **Binding rule:** material resolvers prefer read slots and omit unread roles. New design-property controls use explicit typed bindings. Shared box controls retain the layered shorthand, axis, and side precedence.
- **Rendering rule:** native-only or compile-time-only declarations are not editable Web CSS controls. Missing CSS proof establishes no live control.

Verified at runtime by `e2e/editor-binding-rail.spec.ts` (Button: the shared gap control moves the preview's computed gap and clearing restores the default) and pinned by the read-proof block of `src/components/properties-panel/control-derivation.test.ts`.

The [showcase adoption](design/showcase-component-adoption.md) changes the
inspector's UI composition to generated Accordion, Button, Input and Select
without changing token derivation or override addresses. Input preserves
native number/color semantics; Select provides labeled choices and keyboard
selection. Collapsed sections hide their controls; callers and tests open a
section before editing. The production AST guard requires zero hand-authored
control sites.

### Authoring a component binding

An editor needs **two independent addresses**. The destination is a typed design slot on one component, part and state. The source is a project token or an explicit literal. Store the slot, the binding kind and the typed source. A resolved color is evidence about one theme at one moment. Saving it as the reference would silently detach the instance on the next theme change.

| User intent | Authoritative edit | Expected effect |
| --- | --- | --- |
| Inherit | Delete the instance entry | The current definition and cascade decide the value |
| Link | Store a compatible source ID and path on the instance | Theme changes resolve the same reference again |
| Customize | Store a typed literal on the instance | The value stays fixed across themes |
| Edit shared | Change the referenced project leaf | All readers of that leaf see the change, including readers outside the selected page |

Keep state in the destination. Editing the hover fill must leave the rest fill alone. The selected preview state and open inspector section belong to the editor. They never become authored interaction props. Treat a missing slot, type mismatch or unknown path as an error before publication. A reset should reveal the current default, so copying the old default into the document is incorrect.

The [Designer example](../../examples/designer-animator/README.md#edit-component-appearance) projects [design bindings](../../packages/ds-codegen/src/design-properties.ts) against the committed **Vue** CSS in its [catalog](../../examples/declarative-app/starters.mjs). It stores project-local color and dimension bindings separately from component props and usage edits. The [page host](../../examples/designer-animator/designer/page-host.mjs) reviews page changes and shared app changes together. The [screen adapter](../../examples/designer-animator/designer/model.mjs) owns the screen envelope around the shared document. These formats describe the Vue experiment. Adding an editor field confers no support on another target, the base document schema or the token build.

### Authoring and preview in a consuming application

Keep three decisions separate.

- **What can be edited** comes from a design binding on a contract style, a value type with a project editor and a property read of its variable in the target CSS. A declared variable or a component name alone cannot establish editability. Use the slot as identity. Use the selector to explain which rule and part the person is editing. A variant may win over the base rule.
- **Who owns the change** follows the reference. In Trailbook, Library and Properties send the same typed shared edit to the page host. A palette change belongs to a particular mode in `app.json`. A layout token has one shared value. An instance stores its selected reference or literal on the page. Reset deletes the binding. Never write a resolved color back over a reference during a theme change.
- **Where to observe it** depends on the live consumer. The [Vue starter](../../examples/declarative-app/vue/starter-runtime.mjs) applies a per-instance class to the matching component and its authored parts. A part teleported to the document body loses its original DOM ancestry. Check the consuming element after opening it and keep its identity through a theme change. A computed custom property on a wrapper cannot prove a visible effect. Even matching colors can mislead if the app shell sets the same value. The [browser probe](../../examples/designer-animator/designer/observe-bindings.mjs) briefly changes just the selected variable, checks the property on the live element and restores the original inline style. Keep shell selectors off component-owned paint.

The [Trailbook preview](../../examples/designer-animator/README.md#start-with-trailbook) takes a validated application snapshot from the host. It uses the same [web session](../../examples/declarative-app/web.mjs) and [Vue renderer](../../examples/declarative-app/vue/render.js) as the compiled example. The editor owns selection and history. A preview owns temporary navigation and input state. It has no write operation. Verify that the source stays byte-identical through preview, that the reviewed save changes only the intended leaves and that an independent build reads them. A working preview alone cannot establish persistence.

When extending the catalog, first identify the consuming property and target. Then follow the [runtime check](design/component-token-consumption.md#proving-an-editable-slot) through a fresh build. Keep the contract responsible for the slot, the project responsible for its value, and the renderer responsible for reaching the correct element.

## Load-bearing decisions

These choices are not arbitrary. Changing any of them invalidates load-bearing assumptions elsewhere — call out the breakage if you propose to.

### One shared Web token emitter

[`global.ts`](../../packages/ds-tokens/build/generators/global.ts)
produces one stylesheet for the Web targets. Installations use the
[public subpaths](../../packages/ds-tokens/package.json).

- Load `@fsds/tokens/tokens.css` for the CSS variables and layer order.
- Read `@fsds/tokens/generated/resolved.tokens.json` for resolved data.

The package has no root JavaScript entry. The authoring shards and
composed graph are build inputs. Frameworks can share CSS names and bytes
while computing different values under different ancestors, themes or
shadow boundaries.

### `--fsds-` namespace prefix

Every emitted CSS custom property has the prefix `--fsds-`. The default is set in `packages/ds-tokens/build/core/index.ts:tokenPathToCSSVar`. Brand and density overrides preserve the prefix.

**Why:** consumer applications may run alongside other design systems (a portfolio site, a host shell, a sibling app). `--color-primary` is too generic; `--fsds-semantic-color-foreground-primary` cannot collide.

**Consequence:** contracts always reference the unprefixed dot-path (`semantic.color.foreground.primary`); the prefix is appended at emission. Don't put `--fsds-` in `resolvesTo`. The prefix defaults in two places that must change together: `tokenSlug` in `packages/ds-codegen/src/token-path.ts` (the emit side) and the `prefix` default of `tokenPathToCSSVar` in `packages/ds-tokens/build/core/index.ts` (the declare side). Editing only one recreates the declare/emit mismatch the split exists to prevent.

### Cascade layer order — `core, semantic, components, theme, brand, density`

Load the token stylesheet before the component sheets to establish the
document's layer order. For comparable normal author declarations on the
same element and property, a later layer wins. Unlayered author rules
outrank normal layered rules. An inherited value still yields to a value
declared on the element itself.

[`css.ts`](../../packages/ds-codegen/src/css.ts) places ordinary property
rules in `components.defaults` and slot definitions in `components`.
A brand can override a local default at the component root. Density can
specialize spacing after brand. Inside Lit's shadow tree, inspect
inherited properties and inline shadow styles separately. Document layers
cannot order declarations across those boundaries.

### Brand selector — `[data-brand="<id>"]`

Brand overrides apply via `[data-brand="<id>"] { ... }` attribute selectors, not `.brand-default { ... }` class selectors.

**Why:** data attributes carry one value per attribute. A consumer can `<html data-brand="default">` and not worry about class-list management. A class would invite multi-class composition (`.brand-default .brand-corporate`) which conflicts with cascade-layer semantics. Attribute selectors also pair naturally with `[data-density="<id>"]` and any future `[data-mode]` / `[data-theme]` dimensions — same selector pattern, same shape.

Set `data-brand` on the document or a section. The build discovers brand
files. The [showcase header](../../src/layout/Header.tsx) discovers choices
from readable rules in loaded stylesheets and clears the attribute for
Default. Compare the source files, emitted selectors and loaded options
separately when a brand is missing.

### Theme extension keys

Use `$extensions["fsds.light"]` and `$extensions["fsds.dark"]` for theme
variants. Check both modes on the actual surface and its foreground.

### composed.tokens.json is gitignored

Run `pnpm run tokens:build` to produce the ignored
`packages/ds-tokens/generated/composed.tokens.json` before
`pnpm run generate:check`. The validator reads that intermediate.
Commit the generated CSS and resolved JSON together.

### Preserve the reference when changing a value

If a shared value is wrong, repair its definition and check all readers.
If only one component selects the wrong role, repair its mapping. Before
adding an alias, identify the consumer that must retain the original
address and the semantic role it will continue to select.

## The pipeline, end to end

```
src/<category>/{core,semantic}/*.tokens.json     ← author here (DTCG strict)
                  ↓ compose.ts
                  ↓   - deep-merge every core+semantic shard
                  ↓   - apply core. / semantic. prefix transform on cross-refs
                  ↓   - resolve source references
                  ↓
generated/composed.tokens.json                    ← gitignored intermediate
                  ↓ global.ts
                  ↓   - walk every leaf
                  ↓   - flatten composites (color, dimension, shadow)
                  ↓   - classify into @layer core / @layer semantic
                  ↓   - loadBrandTokens → @layer brand
                  ↓   - loadDensityTokens → @layer density
                  ↓
generated/tokens.css                              ← committed, consumed
                  ↓ vite-plugin-fsds-data.ts
                  ↓
preview iframe <style data-fsds="tokens">         ← runtime consumer

Independently:

<Name>.tokens.json → contract.tokens               ← flat slot map
                  ↓ ds-codegen / cli.ts --validate --check-semantics
                  ↓   validateContractTokens(contract)
                  ↓     - read composed.tokens.json
                  ↓     - project to set of valid dot-paths
                  ↓     - check nonliteral global references
                  ↓
DRIFT report or VALID                              ← the gate
```

## Classified inventory of layered overrides

| Layer | Source | Selector | When to use |
|---|---|---|---|
| `@layer core` | `src/*/core/*.tokens.json` | `:root` | Primitives — palette, raw scales, font weights, shape primitives. Should not reference anything; should be referenced. |
| `@layer semantic` | `src/*/semantic/*.tokens.json` | `:root` | Named aliases of core primitives — `foreground.primary`, `radius.medium`, `gap.grid`. References core via `{path}`. This is what contracts almost always cite. |
| `@layer components` | [Generated CSS](./component-layering.md) | Component selectors and portal scopes | Ordinary properties in `components.defaults`, slot definitions in `components`. Inspect shadow styles separately. |
| `@layer theme` | `$extensions.fsds.{light,dark}` on any token | `.light`, `.dark`, `@media (prefers-color-scheme: dark) :root` | Light/dark variants. Live and load-bearing — theme-flipping pairs must mirror each other, or a surface and its label can both be legible alone and invisible together. |
| `@layer brand` | [Brand files](../../packages/ds-tokens/src/brands) | `[data-brand="<id>"]` and default scopes | Identity and component overrides, including [Orion](../../examples/game-pause-menu/README.md). |
| `@layer density` | [Density files](../../packages/ds-tokens/src/density) | `[data-density="<id>"]` | Content spacing. Check the active reader when changing modes. |

### Adjacent: per-component slot pools

Two sources of component defaults sit alongside the global graph.

| Pool | Source | Selector | Authority |
|---|---|---|---|
| **Component-local slots** | `<Name>.tokens.json` | `.<cssPrefix>` | Per-component themable surface. Slot names are cssPrefix-namespaced (e.g. `--fsds-button-color-background-default`). Authors declare what slots exist per component; consumers override per instance. |
| **Box-model primitive slots** | `box-model.primitive.schema.json` + `primitives/BoxModel.primitive.json` | `.<cssPrefix>` (every component) | Closed slot pool of shared names (`--fsds-box-model-padding-inline-start`, etc.), reset once per component boundary by a shared stylesheet, with component defaults at consumer sites. See [`ARCH-BOX-MODEL-PRIMITIVE-001`](./design/box-model-primitive.md). |

Both can use the global graph. A separate typed design address can
override a property while leaving its default slot intact.

## Palette color ramps

Edit authored sRGB values in
[the palette](../../packages/ds-tokens/src/color/core/palette.tokens.json).
A stop number alone cannot establish contrast. Check the resolved
foreground and background together in each supported mode. Rebuild the
outputs and run the curated pair checks after changing a ramp.

```bash
pnpm -F @fsds/tokens build         # recompose + re-emit tokens.css
pnpm run tokens:check-contrast              # curated AA/AAA pair gate
```

The curated contrast pairs the gate enforces live in
`build/w3c/w3c-contrast-validator.ts` (`extractCanonicalPairs`), evaluated in light and dark.
Adjusting a ramp can move a semantic pair across its threshold — re-point the affected
semantic alias to a wider stop (e.g. `background.disabled` widens to `neutral.100`/`neutral.800`
so disabled foreground keeps AA_LARGE 3:1) rather than loosening the gate.

## How to add a new token

1. Pick the tier — `core` (primitive) or `semantic` (named alias of a primitive).
2. Pick the category — `color`, `dimension`, `shape`, `motion`, `spacing`, `typography`, etc. (mirrors `src/` subdirs).
3. Pick the subtree — the file under `src/<category>/<tier>/<subtree>.tokens.json`. Create a new file if no subtree fits; the composer will pick it up.
4. Author the leaf in strict DTCG 1.0 shape — `$type` MUST be one of the spec types; `$value` MUST conform; dimensions MUST use `px` or `rem`.
5. Run `pnpm -F @fsds/tokens validate` to confirm DTCG-strict pass.
6. Run `pnpm -F @fsds/tokens build` to regenerate `tokens.css`.
7. For a component reader, set `resolvesTo` on the appropriate flat slot in `<Name>.tokens.json`, wire its consumer and run `pnpm run generate:check`. Verify the generated read and exercise the public state that selects it.

## How to add a new brand

1. Author `packages/ds-tokens/src/brands/<id>.tokens.json` with a `$brand` metadata block and a set of token overrides under semantic paths.
2. Use `$extensions.fsds.{light,dark}` for theme variants if needed.
3. Run `pnpm -F @fsds/tokens build`. `loadBrandTokens` auto-detects new brand files.
4. Consumer wires `<html data-brand="<id>">` to activate.

### Component-scoped brand overrides

A brand file can also override a single component's own local token, without touching the shared semantic default every other component consumes. This is a separate capability from the top-level `color`/`typography`/`spacing`/`shape`/`motion` blocks above, keyed by component name instead of semantic path:

1. Add a `components.<Name>.<path>` block to the brand file, where `<Name>` is the PascalCase contract name and `<path>` omits the component prefix. Both consumed local tokens (`components.Card.size.padding.inset`) and design slots (`components.CodeBlock.design.root.shape.radius`) are valid destinations. Run `generate:check` to validate those destinations and `tokens:check-brand-refs` to validate referenced values.
2. Rebuild with `pnpm run tokens:build`. In the [brand generator](../../packages/ds-tokens/build/generators/global.ts), local overrides appear at the brand boundary and on matching component roots so they can win against local defaults. Design overrides appear at the boundary and inherit. Compare Canary's Card padding with its CodeBlock radius in [the generated sheet](../../packages/ds-tokens/generated/tokens.css). A nearer design scope must still be able to change the radius.
3. Check the actual element under the default, a named brand and a nearer override. The unselected default uses a `:where()` guard. A following component class still contributes specificity. A portal outside a branded section needs the intended scope at its destination. Check shadow consumers separately.
4. Schema reference: `packages/ds-tokens/src/brands/_schema.json`'s `components` property description. Use this only for values specific to one component in one brand — for values every component sharing that semantic path should also pick up, use the top-level blocks instead.

The [brand reference resolver](../../packages/ds-tokens/build/lib/brand-reference.ts)
tries the exact path, then the `core.` prefix, then the `semantic.` prefix
against graph leaves. The brand check and CSS generator share this lookup.
Prefer a fully qualified reference when the intended tier matters. Inspect
the emitted `var()` as well as the resolved value. Two aliases can agree
in the default theme and diverge after a theme change.

## How to add a new density mode

Same shape as a brand, but the file lands at `src/density/<id>.tokens.json` with a `$density` metadata block. Consumer wires `<html data-density="<id>">`.

## Cross-references

- [Codegen authority](../codegen-authority.md) identifies the owner of a shared change.
- [Box-model primitive](./design/box-model-primitive.md) explains boundary resets and geometry.
- [Component layering](./component-layering.md) follows a declaration into each stylesheet.
- [Normal form](../normal-form.md#finding-the-shared-rule) distinguishes a shared binding from its users.

## When in doubt

Find a reader, a sibling that should receive the same change and a case
that should remain unchanged. Compare the computed property before the
change, after it and after clearing the override. If the only evidence is
a variable on an ancestor, keep tracing it to the element that paints,
moves or lays out the content.
