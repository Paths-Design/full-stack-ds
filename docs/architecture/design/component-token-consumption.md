---
doc_id: ARCH-COMPONENT-TOKEN-CONSUMPTION-001
authority: architecture
status: implemented
title: Component token consumption
owner: "@darianrosebrook"
updated: 2026-12-17
verified_at_commit: 3600da7a3178d82f0aeca1dbda4b16fda6a72ab7
governs:
  - packages/ds-codegen/src/css-token-consumption.ts
  - packages/ds-codegen/src/lit-token-fallbacks.ts
  - packages/ds-codegen/src/validation/component-token-consumption.ts
  - packages/ds-codegen/src/frameworks/native-token-consumption.ts
  - packages/ds-codegen/src/frameworks/react-native/token-consumption.ts
  - scripts/dead-slot-audit/**
---

# Component token consumption

Component-scoped tokens are an executable interface. A declared address must reach a supported property or behavior. Unset overrides are valid; unused semantic vocabulary is valid. An unused component declaration is a contract error, with no compatibility alias, debt allowance, or reseed mode.

`generate:check` applies `validateComponentTokenConsumption`. Web roots are actual CSS properties, including keyframes, `@starting-style` entry states, and imported shared box-model consumers. The styles sidecar's reserved `@starting-style` key maps selectors to blocks, so the declared-slot walk descends into its nested selectors rather than reading them as slot names. The dependency walk follows `var()` references and nested fallbacks through declarations. A declaration, a disconnected alias chain, a comment, or a quoted example cannot establish consumption. Raw CSS custom-property declarations cannot bypass this rule by avoiding dotted token names. Alias cycles fail validation. The analysis conservatively combines selectors; it does not establish that a selector is reachable in every state.

`audit:dead-slots` additionally reads the emitted CSS for every Web target and checks native dictionaries against their actual emitted lookups. It rejects a missing expected property consumer, an unconsumed emitted declaration, or a cycle. Missing artifacts fail the audit. Its report lives in ignored `tmp/component-token-consumption/`; there is no committed findings baseline to expand.

Web token sheets and Lit inline styles contain only the used declaration closure. Public `design.*` override addresses remain unset and are consumed at the property, retaining the authored fallback chain. Shared box-model defaults remain at consumers, including variant and part defaults. Variant defaults previously occupied side override variables and defeated a consumer's axis/shorthand override; property fallbacks now preserve the shared layer precedence. No per-component reset pool is emitted.

Lit shadow styles place consumed component root defaults in private `--_fsds-*`
properties. Each property or alias reads its public `--fsds-*` address first,
then the private default, then its authored fallback. This lets brand, ancestor
and host values inherit into the shadow tree without a local default masking
them. Core references retain their fallback when the optional global token sheet
is absent. The default inventory comes from normalized consumed Web CSS; native
token projection does not determine which Web addresses exist.

Deliberate part, state and modifier declarations retain their public property
names and ordinary cascade precedence. Explicit CSS-wide reset declarations
also retain their identity and any authored `!important` priority. A present value that is invalid for its consuming
property does not select a `var()` fallback. Aliases resolve where declared:
a same-element base override can change an alias default, while a descendant-only
base override cannot recompute an inherited alias. A public alias override at the
descendant remains effective. Entry styles stay inside `@starting-style` rather
than entering the resting declaration groups.

Native output is projected independently. React Native token dictionaries follow actual typed `tokens.<scope>[name]` reads; Compose follows its emitted `layeredSlot` calls and axis branches plus direct per-component `<Name>TokenScopes[scope]?.get(name)` reads resolved through `fsdsTheme.resolve(...)`; SwiftUI follows emitted color and dimension suffix lookups. Direct Compose reads retain only the addressed scope. Compose's resolver reads reference values from the theme map, so a reference does not justify copying another component-table definition. The registry allowlists govern which explicit native targets may establish a source consumer. Figma descriptors carry contract metadata, not proof of live Figma controls.

`parity:compose-tokens` checks the emitted Compose dictionaries in both directions: each lookup has a definition in its addressed scope, and each definition has a consumer. Shared Compose/RN addresses must agree, while target-specific consumed vocabularies may differ. The existing supported chrome-role, content-color propagation and modifier-order checks remain obligations. Rejection fixtures run with the gate in CI and pre-push; generated toggle dictionaries also run through the Kotlin theme resolver to verify state fallbacks and override precedence. These checks replace the obsolete requirement to stamp identical native token lists.

The projected-content Compose control path consumes all four logical padding edges through `PaddingValues(start, top, end, bottom)`. Its parity obligation uses those canonical box-model slots, replacing the retired size-padding vocabulary; an end-edge override is independent of its starting edge.

Compile-time behavior defaults are distinct from runtime CSS overrides. Toast's notification dwell remains a behavior input and a React Native theme lookup. Web CSS does not declare an inert duration variable. SwiftUI now selects that same dismissal policy instead of using the first unrelated animation duration.

## Proving an editable slot

Static consumption answers whether a declaration has a reader. An editor makes the stronger promise that a particular edit changes the intended instance under the intended conditions. A fallback can be read syntactically and still lose to a higher-priority value. Likewise, a variable set on a canvas ancestor cannot reach a modal teleported outside that subtree by inheritance alone.

For a new control, retain a reproducible example with four observations.

1. Identify the design slot, state, type and generated property that uses it. Choose a test value distinguishable from every relevant default. A generated variable name alone cannot establish that the property changes.
2. Edit through Properties. Inspect the saved JSON for the exact [binding and scope](../tokens-architecture.md#authoring-a-component-binding). Check another instance, a reset and an invalid value. Verify a shared edit reaches the right readers and leaves detached values alone.
3. Reopen and rebuild from those inputs. Inspect the **computed property** on the painted element in each theme. Activate the state that exposes it. For an overlay, open it, inspect the modal itself, dismiss it and check the trigger still works.
4. Retain the input, runnable output and observed values together. Run the [Vue replay](../../../examples/designer-animator/designer/insertion-browser.mjs) for the covered surfaces. A passing fill and radius example does not qualify every part, variant, state, theme pair or framework.


## Retirement decisions

The cleanup changes token declarations and backend lookups, not anatomy or supported axes. Existing property bindings are the retained design surface.

| Retired surface | Retained authority or decision |
| --- | --- |
| Button's old medium-named padding and height aliases | Canonical box-model slots. Compose now reads them; all supported size variants had identical references and fallbacks at the retired and canonical addresses. |
| Alert/AlertNotice per-level padding and typography aliases | The existing level variants redefine the live padding/text/title slots. Icon size can be added as a supported property binding when icon geometry is authored. |
| Field's alternate validating/valid colors and spacing presets | Existing status rules and design bindings govern the actual rendered border, text, and spacing. |
| Avatar, Calendar, NavList, Skeleton, Postcard, Toast alternate color/radius presets | Existing property and variant bindings govern the rendered choices; an extra named preset without a consumer is not a second interface. |
| Chip/Sheet/Table focus aliases | Existing focus properties and generated child controls retain their current bindings. No focus behavior or focus rule is removed. |
| Select icon colors; Image error/icon sizing; Calendar weekday/range vocabulary | These addresses did not bind a supported authored property. This does not delete anatomy or authorize inferring missing behavior from a generated artifact. A future feature must introduce its property and binding together. |
| Remaining duplicate spacing, typography, overlay, accent, and motion names | The current authored property/fallback chain and its typed design override remain authoritative. Unsupported alternate names are removed instead of aliased. |

Real native consumers are retained: Accordion border width, AlertNotice foreground, NavList background, Skeleton small radius, and Toast dismissal dwell. Their absence from Web CSS does not make them dead across targets. The Web inspector offers only the CSS property dependency closure, so native-only slots do not appear as working Web controls.

## Verification and limits

The focused tests introduce orphan declarations, sever property consumers, create disconnected aliases and cycles, and check that native projection retains real lookups while omitting unrelated data. Browser tests exercise defaults, clearing overrides, shared box precedence, nested isolation, and representative interactions. The campaign also compares sampled default computed styles before and after retirement and reviews the composed default/retokened gallery.

The static gate establishes dependency reachability, not arbitrary CSS value validity, accessibility adequacy, selector reachability in every state, or visual correctness under every theme. Native source projection does not by itself establish device behavior or cross-framework visual parity.

## Carousel motion reconciliation

Carousel adds compile-time behavior consumers for its advance dwell and spatial transition duration/easing. The sequence IR validates those references and supplies their resolved values to the web controllers. They are intentionally absent from the CSS declaration closure; changing a CSS variable does not retime these JavaScript behaviors.

## Unresolved native reads

The emission audit also rejects native token reads with no definition. Projection
onto consumed dictionaries must not hide an unknown lookup. React Native uses full
slot identities; Swift accepts its emitted full names or role suffixes; Compose
retains scope identity for direct reads. This closes a gap where a renamed
CodeBlock background could silently fall back to an unpainted native surface.

## Paging composition reconciliation

Composed motion targets require the referenced contract corpus when building IR. The CLI now hydrates referenced style/token sidecars and passes that corpus into token-consumption validation, so child-owned decorative parts can be resolved and checked. The property dependency walk, cycle rejection, target dictionaries, and no-debt rule remain unchanged. Pagination owns its consumed picker tokens; PageNavigator needs no component token sidecar for its literal design-bound defaults. The admission and dead-slot gates pass for this corpus.
