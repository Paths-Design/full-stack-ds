---
doc_id: ARCH-NORMAL-FORM-001
authority: architecture
status: active
title: The Normal Form of Compositional Systems
owner: "@darianrosebrook"
updated: 2026-12-28
verified_at_commit: ea911f06f51518b848a5dba28965fb9a3548d58f
governs:
  - fsds.targets.json
  - packages/ds-codegen/src/validation/admission-descriptor.ts
  - packages/ds-codegen/src/cli.ts
  - packages/ds-codegen/src/box-model.ts
  - packages/ds-codegen/src/list-ownership.ts
  - packages/ds-codegen/src/form-submission.ts
  - packages/ds-codegen/src/active-descendant-source.ts
  - packages/ds-lit/src/primitives/form-association.ts
  - packages/ds-contracts/**/*.contract.json
  - packages/ds-contracts/component.contract.schema.json
  - packages/ds-contracts/primitives/Stack.primitive.json
  - packages/ds-contracts/primitives/primitive.contract.schema.json
  - packages/ds-contracts/a2ui/derive.ts
  - packages/ds-codegen/src/ir.ts
  - packages/ds-codegen/src/interaction.ts
  - packages/ds-codegen/src/interaction-runtime.ts
  - packages/ds-codegen/src/preserve.ts
  - packages/ds-codegen/src/component-token-naming.ts
  - packages/ds-codegen/src/validation/component-design-policy.ts
  - packages/ds-codegen/src/frameworks/**
---

# The Normal Form of Compositional Systems

This design system tests a hypothesis about systems that assemble higher-order artifacts from smaller ones under shared constraints.

> Compositional systems that preserve meaning across heterogeneous targets, regenerate safely and survive transfer to new substrates converge on one architectural shape. The seven properties below are proposed as necessary and jointly sufficient for those outcomes.

That is a claim about observable results. A competing system that achieves the same results without one of the properties would refute necessity. An implementation with all seven that loses consumer behavior under composition would challenge sufficiency. Both tests require independently specified outcomes. This repository provides one case to examine.

The Web DOM targets put pressure on the same contract through hooks, reactive templates, dependency injection and custom elements. If a target needs to infer the meaning of an action from a component name, the abstraction has leaked. If every target agrees on an action that does nothing, the leakage test alone misses the defect. Change the declared fact and observe the effect in a real consumer.

## Evidence status

This document argues from one concrete codebase. The current evidence is:

- The [contract loader](../packages/ds-codegen/src/contracts-fs.ts) discovers <!-- component-count -->55 components. The corpus has one rendered primitive contract, [Stack](../packages/ds-contracts/primitives/Stack.primitive.json).
- The [target registry](../fsds.targets.json) contains <!-- registered-target-count -->12 targets. The [admission rail](specifications/admission-rail.md) covers <!-- rail-admitted-target-count -->6, comprising the <!-- web-framework-count -->5 Web DOM frameworks and React Native. Admission checks generated artifacts. Behavior needs a separate observation for each claimed target.
- The SwiftUI and Jetpack Compose allowlists cover <!-- target-component-count:swiftui -->55 and <!-- target-component-count:jetpack-compose -->52 contracts respectively. The [implementation snapshot](current-implementation-snapshot.md) distinguishes compile, resolver, mounted and device evidence. Figma consumes descriptor data.
- [GPUI](architecture/gpui-target.md), [Unity](architecture/unity-target.md) and [Godot](architecture/godot-target.md) register <!-- target-component-count:gpui -->55, <!-- target-component-count:unity -->55 and <!-- target-component-count:godot -->55 contracts respectively. A registry entry selects a component for generation. Each target guide identifies the smaller claims supported by mounted, editor or exported application checks.
- Boundary checks in the IR that fail on unresolved contract references.
- Regeneration semantics that preserve custom regions while rewriting generated regions.
- An A2UI projection that exposes consumer-facing capability without renderer internals.
- A human product oracle at authorship and whole-component review time: the `src/` showcase projects every contract into component design/developer/token views, renders curated examples, and lets an author change props or repoint component-token values in the live previews. Brand files are discovered from `packages/ds-tokens/src/brands/*.tokens.json`, so adding a brand is one authored file rather than a component rewrite. An unsatisfactory result sends the author back to the owning token or contract. This practice can contradict generated output, but the repository does not claim that every such judgment has a durable per-component sign-off record.

This is sufficient to evaluate how far the seven properties hold in this repository. It is not sufficient, by itself, to prove that every declared fact is influential or correct, or that every compositional system must converge on this shape. The claim's broader scope is left for readers to test against systems they know.

The component design-binding campaign (`COMPONENT-DESIGN-BINDINGS-01`) adds another bounded instance of this split: style sidecars declare a closed design property and an independent override address; the IR publishes those facts; Web CSS supplies override/fallback syntax without changing the default style facts used by native emitters. Its browser witnesses cover editing, clearing, state interaction, and shared box scoping. They do not establish complete cross-platform retokening. `COMPONENT-TOKEN-CONSUMPTION-01` retires unused component declarations and requires property or behavior consumers, while each target emits only its used token closure; this static obligation still does not prove every selector is reachable or every visual decision is adequate. See [component design bindings](architecture/design/component-design-bindings.md).

The image-feed attempt found a declared Text truncation control with no realization and a missing anatomy children outlet. The contract now carries both, and the Angular emitter shares projected content across selectable host tags. Browser checks exercise those facts across the five Web targets; they do not establish arbitrary component completeness. See [the composed page attempt](architecture/design/retoken-page-attempts.md).

The native clipping follow-up preserves a root clipping fact with platform applicability in the IR, then lowers it separately from rounded background paint. SwiftUI region composers explicitly reject unsupported radius units at consumption. The [native follow-up](architecture/design/design-contract-recon.md#native-follow-up) records the macOS pixel and generated-consumer witnesses and their limits; it does not extend the Web override API to native targets.

Native token consumption also requires target-specific evidence. Compose's direct state lookups must retain definitions in the addressed scope, while theme references do not justify unused component-table copies. The native parity gate checks lookup coverage and shared addresses instead of requiring identical dictionaries across backends. Generated Kotlin resolver tests pin toggle fallbacks and override precedence; the projected-content control path consumes all four logical padding edges. See [component token consumption](architecture/design/component-token-consumption.md). These are binding and resolver facts, not native visual parity.

The [showcase usability follow-up](architecture/design/showcase-usability.md) separates component facts from consumer orchestration: Card no longer encodes task status as border chrome; Dialog carries bounded sizing; Walkthrough declares callback and index bindings while its example owns launch, sequence boundaries, and dismissal. Those bindings exposed generic Lit default-expression and React Native channel-read emission defects, repaired in the corresponding backends. Browser checks establish the showcase interactions; they do not establish built-in tour persistence or native anchored-tour behavior.

The [preformatted-content repair](architecture/design/preformatted-content.md) follows another browser counterexample: template indentation became visible text inside CodeBlock. The contract already declared a `pre` host. Vue, Angular, Svelte, and Lit now carry that HTML context through template emission, suppressing generator whitespace without trimming authored values. Exact-text browser checks cover the Web targets with highlighting enabled and disabled; this is a template-realization repair, not a new token or component-specific emitter exception.

The [loading-motion pilot](architecture/motion-substrate.md#first-executable-contract-repeating-loading-indicators)
adds a bounded executable witness: contracts bind repeat drivers to anatomy parts,
MotionIR resolves timing tokens and effect values, and shared Web CSS realizes
Spinner rotation and Skeleton opacity. A renamed contract challenges component
identity assumptions; browser witnesses sample progress, token timing, variants
and static reduced-motion states. Legacy transition prose remains declaration-only.
The Toast countdown additionally binds a decorative part to the existing surface
budget: web animation frames project remaining active time, while the budget alone
requests dismissal. Pause reasons compose and reduced motion substitutes discrete
steps without changing time. Native countdown carriers are not executable.
These loading and dismissal pilots extend the executable contract vocabulary without establishing native motion,
shared clocks, geometry-sensitive timing or a universal animation runtime.

## The discipline this is an instance of

The [component token cohesion migration](architecture/design/component-token-naming.md)
adds generic naming and common design-binding checks at the semantic boundary.
Contracts own state siblings, variant choices and property defaults; backends
read the actual declared token addresses. The emitted-artifact audit also
rejects unknown native reads instead of losing them during projection. Focus
and code typography consume shared semantic families while independent Web
design overrides retain clearing behavior. These are bounded source and browser
facts. Component-scoped declarations and their readers migrate together within
the packages; consumer design-binding addresses retain their identities.

A durable rule tells a contributor which combinations are valid, who owns the decision and what a consumer can rely on. The contract states the rule. The intermediate representation makes it available to each adapter. Checks at the boundary tell us when a new combination violates it.

Choose the check according to what can go wrong. A schema can reject an unknown prop. A compiler can identify a missing required input. A reviewer can spot a misleading example. None of those observations establishes that a mounted control uses its input. A test for that promise needs to change the input through the public API and observe the effect where the user encounters it.

Apply the same standard to human and machine consumers. If either can supply an invalid combination, identify the boundary that rejects it and exercise that path. If the failure is only observable at runtime, make the failing interaction repeatable. A digest can identify which artifact was exercised. Its contents and behavior still need independent checks.

The [ordered-set composition](architecture/paged-collections.md) adds a bounded example of contract semantics below component presentation. A `pagedSet` descriptor and closed value/action bindings normalize into IR; shared target runtimes validate finite requests and keep a one-based field draft independent of accepted position. Pagination and PageNavigator consume those facts, while Carousel retains sequence timing and content ownership. A renamed contract lowers through every Web emitter, and display-only/selectable projection fixtures retain independently supplied completion and progress. These witnesses establish the represented position policy; they do not establish arbitrary activity workflows, validation-gated progression, stable identity under reordering, or native keyboard/visual parity.

## Finding the shared rule

A family is defined by a shared obligation. A single component can belong to several families, and a single rule can have only one current adopter. Counting changed files or framework outputs answers a different question.

1. **Reproduce the action.** Name the caller, input, state owner and expected observation. For example, submit a form, change the selection, reset it and read its entries again.
2. **Find where the promise breaks.** Trace the authored fact through normalization, emitted bindings, runtime ownership and the installed package. Repair the first layer that loses or invents meaning. When the IR already distinguishes the cases, a single adapter can be the right place to fix them.
3. **Derive membership.** Enumerate matches from the loaded contracts and IR. Exercise a real sibling and a similar case that must stay outside the rule. If there is just one match, rename or vary the fixture to challenge name-based dispatch. A synthetic fixture tests the rule without adding another production adopter.
4. **Replay the same action.** Check the affected consumers and the excluded case. Change or remove the binding in a controlled test and require a failure at the promised observation. Run the existing gates on the combined change.

Test transitions as well as initial values. A fresh component with an omitted input and a mounted one after removal can look identical in the contract yet reach different browser states. For an optional CSS custom property, compare fresh absence, an explicit value and removal on the same node. Check zero separately when it is valid. A present declaration containing the text `null` can suppress a CSS fallback.

Progress, Truncate and Image expose different observations for this test. Inspect the loading mask, the height of genuinely overflowing text and the image’s computed fit and position. A short paragraph can occupy the same space with or without a line clamp. For an input with a contract default, check that the declared default takes effect. Omitting a custom property is appropriate only when the consumer should inherit or use a CSS fallback.

A shared function can have more callers than the change has beneficiaries. Trace the condition inside the function back to each public input. For example, [activation](../packages/ds-codegen/src/interaction-runtime.ts) can cancel a native default and can also suppress a callback. Check those outcomes separately. A disabled link must prevent navigation. A summary whose native toggle is already canceled can use the same function without gaining anything from that cancellation rule. Setting an attribute directly on an internal button can help isolate the condition. To claim a second adopter, show how a caller reaches it through the supported API.

Calendar and OTP share an obligation to serialize an assembled value for a form. The former submits date endpoints for a range. The latter combines segments into a string that must retain leading zeros. In light DOM, a successful native input already contributes its own entry. Adding another carrier would duplicate it. In Lit, a shadow input has no outer form owner. The [host adapter](../packages/ds-lit/src/primitives/form-association.ts) uses `ElementInternals` to submit the entries. Segment editing remains a separate OTP behavior. See [data participation](architecture/contract-group-axes.md#axis-7-data-participation).

A relationship can narrow the family inside one instance. The [Field contract](../packages/ds-contracts/components/Field/Field.contract.json) gives a label to its control. An Input in the control slot and an Input in help have the same type and a common ancestor. Only the former should inherit the field’s submission name. Move the same child between those slots and inspect the label target, the submitted entries and the callbacks after an edit. For a checked Checkbox in the control slot, require the same label and submission name while keeping the checked channel separate from the field’s text channel. This test separates membership in the relationship from the mechanism a framework uses to deliver context.

The same distinction applies to structure. Breadcrumbs, NavList and NavTree have projected list items. Only NavTree also matches the native list-item root rule. A list-shaped option must keep its option semantics. Even an identical tag can mislead. Calendar and Table use header cells, but only Table exposes a header cell for the caller to compose.

A runtime version can change which consumers reach a shared operation. Consider the React [Stack primitive](../packages/ds-codegen/src/frameworks/react/primitive-source.ts). Carousel needs its root element to manage the slide sequence. Walkthrough needs its root element to position the tour. On each supported React peer, compare a native button with a Stack rendered as a button. Check the ref on mount and on removal. Then click Next and observe the visible slide and callback. Place the tour against a known anchor and measure its bounds. Identical markup can survive a lost ref, so markup equality alone would miss both failures.

Use the [implementation guide](codegen-authority.md#find-the-smallest-shared-fix) to locate the owner, [consumer projection doctrine](architecture/consumer-projection-doctrine.md#prove-a-promise-at-the-point-of-use) to design the observation and [release procedure](release-procedure.md#qualifying-consumer-evidence) to bind it to installed archives.

One contract can exercise two rules with different reach. The web
[numeric formatter](architecture/localization.md#formatting-a-numeric-value)
reads Progress content. The Lit style binding also affects Divider,
Image, ShowMore, Spinner and Truncate. Test the formatter with zero and an absent value. Test the
style binding by removing an attribute from a mounted element and
comparing the result with fresh omission. These checks isolate the
callback contract from the adapter's handling of missing values.

## The seven properties

A system in normal form has all seven of these properties. They are not independent — several imply the others — but each is worth naming because the failure modes look different when each is absent.

### 1. A typed contract that owns semantic authority for the artifact

There is exactly one governed source corpus where the meaning of an artifact lives. In this repo, the semantic root is `packages/ds-contracts/components/<Name>/<Name>.contract.json`, validated against `component.contract.schema.json`; adjacent schema-validated token and style sidecars own its realization bindings. Usage sidecars are curated documentation inputs, not codegen semantics. Generated source, generated tests, CSS, and agent-facing descriptors derive from those authorities. A human changes the owning contract or sidecar, not the generated framework realization, to make a durable change.

The word "semantic" is doing work. The contract owns what the component *means*: its anatomy, its props' types, its accessible role, its keyboard behavior, the channels through which it communicates with consumers, the events it emits. The contract does not own how any specific framework renders it, what classnames a particular CSS methodology generates, or what test harness runs against it. Those are realization details, downstream.

### 2. A framework-neutral intermediate representation derived from the contract by deterministic projection

The generator assembles a component IR in [ir.ts](../packages/ds-codegen/src/ir.ts) with focused builders such as [interaction.ts](../packages/ds-codegen/src/interaction.ts). A form control declares when to commit. The IR resolves its channel and target part. The adapter chooses the framework listener that implements that commit.

A reproducible projection requires the full input set. The [CLI](../packages/ds-codegen/src/cli.ts) loads validated components with style and token sidecars, merges box-model defaults and supplies the contract map for cross-component references. A change to a referenced part can affect its caller even when the caller's JSON is identical. Fix the inputs and generator revision when comparing IR. For generated files, also account for the target, environment and preserved custom regions. The [admission rail](specifications/admission-rail.md) describes the checks on those files.

### 3. A small set of typed primitives for composition

The Web DOM corpus declares one rendered primitive, `Stack`. That constrains the vocabulary available to contract authors. It does not prescribe a component tree.

Compare the generated [React Button](../packages/ds-react/src/components/Button/Button.tsx) with the [Angular Button](../packages/ds-angular/src/components/Button/Button.component.ts). React delegates to `Stack` with `layout="native"` and `as="button"`. Angular renders the native button directly. In [React Dialog](../packages/ds-react/src/components/Dialog/Dialog.tsx), a frame uses Stack and a distinct panel owns `role="dialog"`. Check focus and labeling on the panel. Counting Stack calls would miss the owner.

Runtime helpers such as focus traps and field association carry behavior to a target. Introducing a missing adapter for an existing relation leaves the rendered primitive vocabulary unchanged. A proposal for a new rendered primitive should identify the composition the existing vocabulary cannot express and the contract that would govern it.

### 4. Idiomatic targets that leave contract interpretation to the IR

The five Web DOM framework emitters under `packages/ds-codegen/src/frameworks/<framework>/` each consume the IR and produce framework-idiomatic source. "Idiomatic" is the operative word: the React output uses hooks, the Vue output uses composables, the Svelte output uses `.svelte.ts` rune-based stores, the Angular output uses signals with standalone components, the Lit output uses reactive controllers on `LitElement`. These are structurally opposed paradigms — immutable virtual-DOM with hooks vs. mutable shadow-DOM with controllers — and the contract abstraction spans both.

The rule for contributors is to interpret shared meaning once. When a backend needs to read a raw contract field or switch on a component name, identify the missing normalized fact. Check [codegen authority](codegen-authority.md) and test the emitter with the component and part names varied where the contract permits. The name check has a bounded scope. A backend can still lose an event, bind the wrong host or ignore a fact without mentioning a component name.

A strong prediction would be that adding a target requires just an emitter against a fixed IR. Native targets put pressure on that prediction. The IR carries token facts and scopes, normalized channels, surfaces and root semantics so that a target can choose appropriate platform mechanisms. A new substrate can require new shared facts. This repository does not measure a constant cost per target.

The native work also found the boundary of the claim: the contract and IR own portable shape, channel, and static token facts; substrate interaction physics remain target-runtime responsibility unless the contract explicitly models them. That is not a framework escape hatch, but it is a narrower claim than "all UI semantics are substrate-neutral." For those native extensions, additional representation cost landed in the IR. The bounded Unity UI Toolkit pilot subsequently reused existing boolean-control, item-interaction and anchored-surface facts without extending the IR. Its shared C# runtime owns Unity event delivery and panel geometry; its initial visual skin and supported option adapters are bounded backend work, not proof of universal design portability.

### 5. Boundary linters that fail loud on references to non-existent contract entities

In the [Checkbox contract](../packages/ds-contracts/components/Checkbox/Checkbox.contract.json), the input's `checked` binding reads `channel:checked.value`. In a test fixture, change just the reference to a nonexistent channel. The DOM validator must reject the reference during IR construction. A value read belongs in the binding. An action such as the [Select](../packages/ds-contracts/components/Select/Select.contract.json) trigger's `channel:open.onChange` belongs in the event map.

A system in normal form has fail-loud linters at *every* boundary where the system can detect ambiguity the author could not. The DOM-binding check and schema validation against `component.contract.schema.json` are fail-closed. So is component-owned text: an unparseable `message:` reference fails the IR build rather than rendering its own text, and the localization gate refuses a letter-bearing literal on every route text could take into a component (see [component message catalogs](architecture/localization.md)). Unresolved type references are reported, but generation continues with `unknown` unless `--strict-types` is supplied; that diagnostic is not a default fail-closed type boundary.

### 6. Stable mutable/immutable site discipline that allows human edits to survive regeneration without violating invariants

Generated files in this repo use `@generated:start`/`@generated:end` and `@custom:start`/`@custom:end` markers (`packages/ds-codegen/src/preserve.ts`). On regeneration, content inside `@custom` blocks is preserved verbatim across runs; `@generated` blocks are rewritten. CSS and pure scaffolding are always regenerated. Hand-authored TSX with detected interactive logic is preserved unless `--force` is passed.

The discipline matters because the alternative is the file mode every code generator eventually adopts: "generate once, then never regenerate, because the team has hand-edited the output." That mode means the contract is no longer authoritative. The marker discipline keeps the contract authoritative while permitting humans to extend the artifact at known sites.

Put durable edits at the owning layer. In generated source, use only an admitted custom region. Regeneration and committed-tree comparison expose changes to generated bytes, while the custom-region audit checks the occupied sites.

### 7. A consumer-facing descriptor projected from the contract that strips renderer-internal seams and exposes only what the consumer is allowed to depend on

In this repo, the clearest instance is `packages/ds-contracts/a2ui/derive.ts`. The A2UI descriptor takes a component contract and projects it into an agent-facing view: prop allowlist, accepts, enum, required, events, form. It excludes by name (such as `className`, `style`, `id`, names ending in `Ref` and `on*` handlers) and by type (such as `Ref<…>`, `HTMLAttributes` and function types) — the seams that exist for renderer reasons and have no semantic meaning to a downstream consumer.

The point is not that agents are the only consumer. The point is that *every* consumer gets a projection of the contract scoped to what they are allowed to depend on. Documentation sites get prop tables. Design tools get tokens and variants. Test generators get behavior channels. Each projection is a deterministic derivation from the contract, and each one strips the seams that would let a consumer take a dependency on something that is not contractually stable.

A system in normal form has at least one such descriptor for every class of consumer that needs to reason about it without owning it.

## How the seven properties hang together

The contract defines the obligation. The IR resolves references and hands the same decision to each emitter. A small primitive vocabulary limits how many independent realizations the author must specify. Validation checks the references before emission, regeneration preserves designated edits and consumer descriptors expose supported choices.

These properties predict different failure modes. To test the diagnosis, identify an observation that could contradict it.

| Suspected gap | What to check |
| --- | --- |
| Competing authorities | Change a single authored fact and inspect every dependent projection. |
| Repeated interpretation | Rename the component while preserving its semantics and compare the emitted bindings across adapters. |
| Too many independent primitives | Try the same composition through both paths and compare ownership of state and focus. |
| Target leakage | Find the fact that would let a second backend realize the same action without guessing its meaning. |
| Missing validation | Break a reference and require rejection at the boundary that can resolve it. |
| Unstable edit ownership | Regenerate with edits inside and outside a custom region and compare bytes. |
| Leaking implementation details | Change a renderer detail and replay a consumer that uses only the published interface. |

## Semantic builders worth reading

The builders in [ir.ts](../packages/ds-codegen/src/ir.ts) and [interaction.ts](../packages/ds-codegen/src/interaction.ts) illustrate the distinction between validating a fact, attaching a binding and observing its effect.

**`validateDomBindings`** derives the known channels and props, resolves iteration sources and delegates the tree walk to `validateDomNode`. This catches unresolved references. A reference to the wrong existing channel could still resolve. Exercise the action and check which value and callback actually change.

**`buildFormControlIR`** resolves the interactive part, value model and commit semantic (`input`, `change` or `activation`). It checks part identity, cardinality and channel compatibility and attaches a normalized event. React can spell a per-input text commit `onChange` where other web targets use `input`. The native element that receives a label may sit inside a wrapper. Check the label target again after replacing the control. Submission is a separate `form` obligation. A boolean channel on a button such as ToggleSwitch does not by itself produce a form entry.

`buildInteractionIR` in `interaction.ts` applies the same discipline to trigger/content relationships. Contracts name the channel, triggering parts, operation and presence policy. It validates those references, synthesizes plain activation bindings, and binds trapped content to a focus handle. The shared web runtime owns controlled-state commits, cancellation and repeated-item transitions; framework adapters own reactive inputs and host attachment. Renamed-contract tests and browser witnesses cover this migration, including the matrix disclosure and real inactive-panel visibility. They do not establish complete focus-policy or accessibility parity; see [Interaction substrate](architecture/interaction-substrate.md).

**`buildKeyboardActions`** lowers a declared keyboard behavior on its owning part. The [schema](../packages/ds-contracts/component.contract.schema.json) defines the allowed operations. Compare [Select](../packages/ds-contracts/components/Select/Select.contract.json) with [Command](../packages/ds-contracts/components/Command/Command.contract.json). A roving operation moves DOM focus between options. Command keeps focus on the input and [updates its active descendant](../packages/ds-codegen/src/active-descendant-source.ts). Both can change the highlighted option on ArrowDown. Check which element retains focus, which option is referenced and what Enter activates. Highlight alone cannot distinguish the two policies. A keyboard entry without a behavior can describe native or primitive handling without generating a keydown operation. An Escape in `dismissal.triggers` that names a `targetPart` generates a keydown on that part, and the IR rejects it beside another keyboard behavior there.

These builders make the distinction between declared intent and an attached, observable realization explicit.

The Dialog opening-focus repair is a further bounded realization of the same split. The contract binds optional selector/element-ID props; `focusTargetProps` derives their primitive targets in the IR; each web adapter follows its mounted panel and preserves the activation's return target through portal replacement. Renamed-policy tests reject dependence on conventional prop names, and `e2e/dialog-focus.spec.ts` checks opening, static-content targeting, wrapping, return and non-modal focus across the five Web targets. The React conditional-composition regression fails with the original hook. This does not establish outside inertness, native focus parity, or realization of the contract's legacy transition prose.

## The cross-paradigm spread is the test

The five Web DOM frameworks were chosen for paradigm spread, not popularity. The contract must drive:

- **React** — function components, hooks (`useEffect`, `useState`, `useCallback`), synthetic events, virtual DOM, immutable props, hooks-as-state.
- **Vue 3** — single-file components, `<script setup>`, reactive composables, refs and reactives, template syntax with directives, value-shaped event handlers.
- **Svelte 5** — `.svelte` compiler output, runes (`$state`, `$derived`, `$effect`), `.svelte.ts` for shared logic, native event handlers, compiler-driven reactivity.
- **Angular** — standalone components, signals, dependency injection, decorators, RxJS-adjacent reactivity, change detection, two-way binding via `[(ngModel)]`-style conventions.
- **Lit** — web components, `LitElement`, reactive properties, reactive controllers, shadow DOM, tagged template literals, attribute reflection.

Hooks vs. controllers, virtual DOM vs. shadow DOM, immutable props vs. mutable reactive properties, synthetic events vs. native events, function components vs. classes. These paradigms are not minor variations on a theme. They are different answers to the same questions, and the contract must give an answer that is correct in each idiom without being framed in any of them.

The emitter check `no-component-name-lore.test.ts` rejects a class of name-based special cases in its enforced scope. A different failure is agreeing across frameworks while ignoring a fact. The [implementation snapshot](current-implementation-snapshot.md) records the full contract-oracle measurement at `71dbe276` and separate targeted detections for Dialog at `0641cf9f` and Card at `e6303029`. Treat each observation as evidence for its measured revision. For a new release, test the affected consumers together on the candidate.

## Limits of the argument

One implementation can demonstrate that these properties coexist. It cannot establish that all successful systems require them. Testing that stronger hypothesis requires a comparison against other designs. The number of generated targets alone cannot establish production readiness, accessibility or the cost of extending them.

## Falsification conditions

The claim is broad. It is also narrow enough to be falsified. The clean falsifications:

1. **A system lacking one property that matches or beats this system on predeclared outcomes.** "Works well" cannot be defined by restating the seven properties. On a fixed corpus and target sequence, compare externally observable measures such as semantic-defect escape under seeded mutations, regeneration loss/divergence, marginal engineering time for the next heterogeneous target, and consumer breakage after renderer-internal refactors. Declare the workload and thresholds before observing the result. A system without a framework-neutral IR, fail-loud boundary linters, or consumer descriptors that matches those outcomes would falsify the necessity of property 2, 5, or 7 respectively.

2. **A system with these seven properties that fails to compose.** Built the way the document describes, runs into the symptom catalog anyway. This would tell us the properties are insufficient and there is at least one more.

3. **A class of compositional systems where the contract cannot be made framework-neutral.** If there is a domain where the substrate fundamentally requires per-target semantic interpretation — and not just per-target syntactic translation — then property 4 fails for that class, and the claim must be narrowed.

The seven properties are stated at the level of generality where they are meant to compare against other compositional systems. Whether they do is left to the reader to test against systems they know.

## What this codebase demonstrates, and does not

The GPUI extension adds source-bearing style rules and normalized host activation
keys to the IR without changing existing Web behavior or adding a rendered
primitive contract. The normalizer retains selector/property residue and source
platform restrictions; the emitter consumes those facts instead of reparsing raw
style sidecars. The Rust substrate owns event delivery and supported paint.
This is a bounded projection of authored Web style vocabulary, not proof of a
substrate-neutral style language. Actual gallery inspection exposed a thin-border
paint failure that resolved-style tests missed, motivating an independent native
paint witness and a generic edge repair. Renderer sharpness, accessibility and
complete component semantics remain separate obligations.

Retained GPUI content consumes the existing default/named insertion sites and
positive/inverted presence guards. Entity handles retain child state while each
frame recreates elements from content recipes. Mounted owner redraws and nested
control input test those lifecycle edges. This realizes a bounded composition
path without adding component-name dispatch; compound parts, referenced-component
lowering and general view-placement ownership remain separate obligations.

The shared IR carries normalized decorative part ownership and repeated
ancestry for motion ports. React Native delivers
one owner's elapsed sample through an explicit composition edge and clears the
binding before nested consumers. Generated and host-shim regressions cover
that boundary and preservation of remaining reading time. This extends the
existing contract/IR split without proving native control appearance or full
platform parity; those gaps remain open in the Carousel acceptance criteria.
The subsequent native rotation-control repair uses the same sequence timing
fact to omit Start/Stop for disabled budgets, while retaining manual navigation.
Generated-component regressions cover the disabled duration cases and live
re-enabling; the change does not add a component-specific emitter rule.
Native icon delivery now lowers the existing `iconGlyph` fact through the
committed catalog and a native SVG renderer. Generated Icon and nested NavTree
tests cover bound names, sizes, explicit paint and layout isolation without
component-name dispatch. This repairs the missing glyph source path; simulator
pixels, inherited control color and broader native presentation remain separate
verification obligations.

The Image media probe exercises a further bounded use of the existing normal
form: finite value maps are accepted in `cssVariableBindings` as well as
attribute bindings, with the same source/domain validation. Image maps semantic
ratio presets to Web CSS ratios in its contract; emitters consume the normalized
map without knowing the component's name. This is a DOM realization, not evidence
that a native backend supports arbitrary CSS-variable bindings. React Native's
runtime-use collection now follows only the CSS bindings its existing native
lowerings actually consume. See [the page attempts](architecture/design/retoken-page-attempts.md).

The corpus shows how the same typed inputs and shared IR drive several idiomatic outputs. Focused builders, runtime adapters and consumer checks are part of the work. Inspect their respective obligations before attributing a result to the rendered primitive.

Claims about platform behavior stop at the observed consumer. A macOS host check cannot establish iOS or Android behavior. A Unity Editor panel and a Godot exported application can agree on state traces while differing in foreground paint or accessibility. Transfer beyond UI engineering remains an open question.

The Compose supplied-source follow-up restores consumption of the shared
minimum-height slot in its outer chrome. All source branches use a minimum
constraint rather than a fixed height. Token parity, renamed-contract source
checks and Kotlin library compilation/tests establish the binding; they do not
establish rendered layout on Android devices.

## Carousel motion reconciliation

Carousel adds normalized sequence and motion facts without another rendered primitive contract. Renamed-contract tests exercise each web emitter to guard against component-name dispatch. React Native derives navigation, controlled index, reading-budget and token-resolved movement bindings from that sequence IR. A generated consumer's own autoplay clock drives a recorded iOS Simulator slide transition, with intermediate pixels observed; its controls, icons and progress presentation remain incomplete. SwiftUI emits Carousel; the Compose allowlist excludes it. See [native implementation boundaries](architecture/carousel-sequences.md#native-implementation-work-in-progress) and the [bounded iOS witness](testing/native-carousel-probe.md).

Each progress binding declares its presentation condition in the motion contract.
The IR validates the variant axis and choices. Web runtimes project visibility
without restarting the shared budget. Browser tests cover default and explicit
indicator modes. Carousel is on the [Godot allowlist](../fsds.targets.json).
The bounded Godot probe checks presentation conditions, part ownership and
timer validity. Registration and those checks leave native styling parity open.

Figma descriptors carry normalized motion facts with a `descriptor-only`
realization label. Their serialized sequence metadata preserves the control
channel, shared reading budget, both progress bindings and size-aware movement
profile. Renamed-channel and transfer tests establish that metadata survives
emission; they do not establish a Figma prototype or native execution.
