---
doc_id: ARCH-CODEGEN-AUTHORITY-001
authority: architecture
status: active
title: Codegen Semantic Authority
owner: "@darianrosebrook"
updated: 2026-12-25
governs:
  - packages/ds-codegen/src/ir.ts
  - packages/ds-codegen/src/semantics.ts
  - packages/ds-codegen/src/test-plan.ts
  - packages/ds-codegen/src/frameworks/react
  - packages/ds-codegen/src/frameworks/vue
  - packages/ds-codegen/src/frameworks/svelte
  - packages/ds-codegen/src/frameworks/lit
  - packages/ds-codegen/src/frameworks/angular
  - packages/ds-codegen/src/frameworks/react-native
  - packages/ds-codegen/src/frameworks/swift
  - packages/ds-codegen/src/frameworks/jetpack-compose
  - packages/ds-codegen/src/validation
---

# Codegen semantic authority

This document defines where generation semantics may live in `@fsds/codegen` and the per-framework packages.

The project's central claim is not "we can generate a design system." It is:

> A component's durable semantics live in the contract, with each framework acting only as a realization backend.

If the generated system works only because emitters accumulate hand-authored component lore — "if `ShowMore`, do this," "if `Tabs`, do that," "if `Tooltip`, wire this specially" — then the contract is not the source of truth. The emitter has become the actual design-system authoring layer.

This document is the architectural guardrail that prevents that drift.

## The authority split

```
Contract              declares component semantics
Semantic IR           normalizes contract into framework-neutral facts
Framework emitter     lowers IR into idiomatic framework syntax
Admission rail        validates that emitted artifacts pass framework tooling
Behavioral tests      validate that runtime behavior satisfies the contract
```

### Contract owns component intent

The contract should say things like: this part is a trigger; this channel is `open`; this binding controls `aria-expanded`; this node's visible label comes from `summary`; this option has role `option`; this popover content is interactive; this image requires `alt`.

The contract should **not** know that Svelte rejects `textContent={...}` while React accepts it as a prop-like DOM property. That is realization knowledge, not semantic knowledge.

### IR owns normalized semantic facts

The IR should turn contract facts into framework-neutral emission facts:

- "this binding is a text-node child" (not a JSX prop / Svelte attribute / Lit template-property)
- "this attribute is ARIA Booleanish"
- "this event extracts a boolean channel from a checkbox host" (DOM-native `.checked`)
- "this event toggles a boolean channel from a button host" (no native readback)
- "this role requires focusability"
- "this host has an implicit role, so explicit role would be redundant"

These are not React/Svelte/Vue decisions. They are normalized DOM, accessibility, and interaction facts. Every framework emitter consumes the same IR fact and lowers it idiomatically.

`anatomy.dom.projectedCollection` declares a native list's authored item part, decorative separator part, and string separator prop. Its container projects one default children region; consumers own links and current-page state. The IR supplies a namespaced CSS string carrier, serialized as text by web emitters, and an item-host fact for Angular's native list-item selector. Web separators use an empty CSS content alternative and exclude items with the `hidden` attribute from separator placement. React Native separates synchronous authored leaves while preserving their key scopes and marks the decoration's native Text host as accessibility-hidden. A supplied native component counts as one authored item; its internal output is not inspected. Figma carries descriptor-only facts. SwiftUI, Compose, Unity, Godot, and GPUI retain explicit separator omissions instead of claiming a rendering path.

An authored `aria-disabled` binding on an anchor produces `DomNodeIR.disabledActivation`. Web realizations omit `href` while disabled, retain the contract's explicit role and tab order, and guard activation callbacks before native navigation. The portable callback event exposes `defaultPrevented` and `preventDefault()`; enabled navigation remains the browser's default action. React Native composes that callback with its URL-opening action and projects disabled text styling only where a rendered text consumer applies it. Native engine projections that cannot provide the event's cancellation semantics retain explicit omissions rather than narrowing the callback payload silently.

State suppression resolves the union of category targets and named dimension targets. A named dimension identifies its declared state values, not a CSS pseudo with the dimension's name. Suppressing a pointer dimension can therefore exclude hover and visited styling while retaining a keyboard focus indicator. The CSS blocks and design-binding selectors share that resolution; the Figma planner retains the resolved relation as metadata.

### Framework emitter owns realization syntax and idioms

The Svelte emitter is allowed to know:

- a text-child binding becomes `{expr}` child content, not `textContent={expr}`
- a boolean attribute is written in Svelte's accepted form
- a snippet/action split is required for host adoption
- Svelte warnings are admission-relevant and may require `<!-- svelte-ignore -->`

It is **not** allowed to know:

- "`ShowMore` gets special handling"
- "buttons in `Walkthrough` should get aria-label synthesized from part name"
- "the `openness` channel on `Accordion` needs Boolean coercion"

The first three are framework realization. The last three would be hidden product semantics encoded in the wrong place.

### Admission rail owns detection, not generation policy

The admission rail (`pnpm run governed:rail`) proves that emitted artifacts are accepted by the framework compiler/parser/language server. It does not become a place where hidden generation policy lives. It can tell us "Svelte rejects this," but it should not silently decide "therefore `ShowMore` should be emitted differently."

For the rail itself — what it proves, the four evidence rungs (artifact / contract / emitter / environment attribution), the diagnostic-code reading guide, the doctrinal non-claims (no determinism, no environment attestation, no per-file proof, no semantic correctness, changed-artifact scope ≠ reduced gate), and the verifier-never-throws posture — see [`docs/specifications/admission-rail.md`](./specifications/admission-rail.md).

## The non-negotiable invariant

> **No durable framework emitter rule may branch on component identity unless the branch is explicitly marked temporary, cites the missing contract/IR semantic fact, and has a removal follow-up.**

Rules are allowed to branch on:

- HTML tag (`button` vs `input` vs `details`)
- ARIA role (`option`, `dialog`, `tablist`)
- Anatomy part role (`trigger`, `content`, `overlay`)
- Channel kind (controlled state, anchor toggle, dismissal trigger)
- Channel value type (`boolean`, `string`, `number`, `Date`, union, array)
- Host capability (form-control with `.checked`/`.value` vs non-form-control)
- Form-control capability (`part`, value model/channel, commit semantic)
- Surface capability axes (attachment, positioning, presence, modality)
- Binding kind (`prop`, `literal`, `channel`, `text_child`)
- Framework grammar / type system / a11y validator constraints

Rules are **not** allowed to branch on:

- Component name (`if (ir.name === "Tooltip")`)
- Hardcoded prop names that only make sense for one component
- Test name or file path

## Find the smallest shared fix

Start with the failed consumer action. Name the part that should respond, the
value it should read and the observable effect. A family consists of contracts
that need the same rule under the same conditions. A shared category or
filename gives no such guarantee.

| What fails | Where to make the change | What would falsify the choice |
|---|---|---|
| A contract omits a fact the grammar already expresses | Bind the prop, part, event or style in that contract. | A sibling with a correct declaration fails in the same way. |
| Several declarations require the same interpretation | Validate and normalize the fact in IR. Share the transition or serialization logic across targets that implement it. | The rule needs a component name, private CSS prefix or incidental tree depth to decide its meaning. |
| The normalized fact is correct and one target loses it | Repair that target’s host binding, timing or type projection. | A second target derives the same missing fact independently. Check the shared input first. |
| Only the fixture or verifier loses the effect | Repair the consumer or observation and keep a failing example of the bad evidence. | The unmodified installed package still fails an independent valid use. |

Check two independent dimensions of reach.

- **Across contracts**, try a real sibling with different anatomy and a close
  counterexample that must stay outside the rule. A renamed fixture detects
  name checks. It cannot demonstrate a second adopter.
- **Across targets**, follow the same fact through each affected adapter to
  the public result. A component working in every web framework is still one
  adopter. A common helper can also have just one adopter.

For example, [form submission](architecture/contract-group-axes.md#axis-7-data-participation)
uses the accepted value for both a date range and a segmented string. Their
editing algorithms differ. Reusing the serializer does not entitle either
component to the other’s editing behavior. Keep a single-use rule local to
its actual owner until a second use clarifies which parts transfer.

In Svelte, inspect the complete attribute path. `CommandItem` and
`SelectOption` pass native attributes to `Stack`, which renders a list item.
`SelectTrigger` uses the same path for a button. Supply a distinctive
`aria-label` and an `onclick` handler to each part. Check the accessible name
and the element receiving the click. `NavTreeItem` also uses `Stack`, but
its own props do not forward arbitrary attributes. A search for `<Stack`
alone would overstate the reach of a forwarding change.

## Classification fields every durable emitter rule must declare

When adding a new generation rule, document:

```
source fact:    contract | IR | framework grammar | framework type system | framework a11y validator
applies by:     tag | role | binding kind | channel value type | host capability | surface kind
removable when: <upstream change that would invalidate this rule>
```

If you cannot fill in `source fact` and `applies by` without referencing a component name, the rule does not belong in the emitter. Move it upstream (contract or IR), or mark it as a temporary exception with a removal task.

## Temporary exception protocol

Sometimes a rule cannot be promoted upstream immediately because the IR doesn't yet carry the required fact. In that case the emitter exception is allowed, but only under this protocol:

```ts
// TEMPORARY EMITTER EXCEPTION
// Reason: IR does not yet carry `text_child` binding kind; contract
// uses `textContent` as authoring shorthand. Emitter lowers ad hoc
// for Svelte until CODEGEN-IR-TEXT-CHILD-01 lands.
// Removal: CODEGEN-IR-TEXT-CHILD-01.
if (key === "textContent") { ... }
```

The exception **must**:

1. Cite the upstream fact it's standing in for.
2. Name the follow-up task that removes it.
3. Not branch on component identity.

Exceptions without a removal task accumulate into scar tissue. They lose their explanation when the author rotates off the codebase, and future readers cannot tell "is this safe to remove?" That is exactly the failure mode this document exists to prevent.

## Classified inventory of current emitter rules

This inventory was produced as part of CODEGEN-SEMANTIC-AUTHORITY-01. It documents every durable emitter rule as of the audit and its authority classification.

### Healthy (generic, properly placed)

| Rule | Lives in | Source fact | Applies by |
|---|---|---|---|
| `composeRefs` / `composeEventHandlers` | React substrate | React grammar (ref + synthetic event composition) | React language |
| `isInsideSurface(anchor ∪ content)` boundary predicate | React + Vue + Svelte + Lit + Angular substrates | DOM focus semantics | Surface anatomy |
| `SurfaceDataMarker` template-literal type | Vue + Svelte substrates | Contract `cssPrefix` | Surface emit |
| `AnchoredSurfacePolicy` + `resolveAnchoredSurfacePolicy` | Shared `semantics.ts` | Contract `surface.{anchor, positioning, dismissal, content}` | Part-attached anchored capability |
| `resolveSurfaceAttachment` + `isPartAnchoredSurface` | Shared `semantics.ts` | Contract `surface.{anchor, positioning}` | Attachment and positioning axes |
| `FormControlIR` + `buildFormControlIR` | Shared `ir.ts` | Contract `formControl` + anatomy + channel | Control part, value model, commit timing |
| Static referenced-component props | Lit component emitter | IR `ComponentInstanceIR.attrs` prop/attribute classification | Declared target props use property binding; host attributes retain attribute binding |
| Compound disclosure button hosts | Lit component emitter | Normalized disclosure interaction and contract trigger anatomy | Custom-element button host retains native border-box sizing; a declared disabled prop guards the root activation boundary |
| Native table template content | Lit component emitter and `native-template-content.ts` | HTML insertion modes plus IR native part tags, classes and forwarded attributes | Table/section/row consumer insertions use a reactive `renderContent` callback; native template helpers preserve tags and part styling |
| Native table attribute types and spellings | Shared `ir.ts` with web emitter lowering | HTML global/cell/header attributes and ARIA sort tokens | Native part tags select metadata; emitters preserve framework style types and lower `ariaSort` to `aria-sort` |
| Shadow component token defaults | Shared CSS lowering and `lit-token-fallbacks.ts` | Consumed normalized root CSS declarations, public component namespace and CSS inheritance | Lit reads public values before private defaults; explicit local overrides and CSS-wide resets retain cascade identity |
| `nativeRadioChannel` + `requestNativeRadioChange` | Shared `ir.ts` + interaction runtime; Vue/Svelte/Angular/Lit syntax lowering | Native radio host, string selection channel, matching checked predicate and native value binding | Native radio change requests whose form value is the selection key |
| `nativeTextChannel` + `requestNativeTextChange` / `useNativeTextValue` | Shared `ir.ts` + interaction runtime; React host adapter and Vue/Svelte/Angular/Lit syntax lowering | Native input/textarea value and input/change request bound to the same string channel | Native text ownership, with composition drafts retained until commit |
| `EventValueStrategy` + `resolveEventValueStrategy` | Shared `semantics.ts` | Host capability + channel valueType + callback kind | Event extraction site |
| `requiredProps` + `placeholderForPropType` | Test plan | Contract `prop.required` + `prop.type` + `definedTypes` | Prop type shape |
| `defaultOpen` conditional emission | Svelte hook emitter | Channel `defaultValueProp` presence | Channel shape |
| Content-transform lowering (`highlight` → one text-only span per token; declared gate → single plain run) + byte-identical shared-runtime emission | React + Vue + Svelte + Lit + Angular emitters (`isContentTransform` / `collectContentTransforms`); CLI runtime copy (`shipsContentTransformRuntime` flag); React-Native + SwiftUI prop-text degradation | IR `ContentTransformIR` (content directive; closed transform set, schema-enforced) | Content-transform directive — never a component name |

Native table template insertion applies where HTML forbids slot elements:
`table`, `thead`, `tbody`, `tfoot` and `tr`. Slots inside cells and captions
retain ordinary flow-content lowering. Named insertion points pass their name
to the callback. Part helpers derive their native tag, class and attributes
from the existing IR. This Lit realization is removable if shadow-slot table
composition supplies equivalent native ancestry, layout and styling.

Lit compound disclosure triggers replace a native button with a custom-element
host. Their border-box sizing preserves the native button's width and padding
boundary. A declared disabled prop guards the root activation method, including
programmatic events. These realization rules are removable when the trigger
uses a native button that supplies equivalent sizing and activation suppression.

Native radio activation changes the browser's checked group before the value
request reaches the parent. The shared helper restores that group from the
accepted channel value after the request, preserving focus and callback errors.
React relies on its renderer's group restoration. The additional lowering is
removable when the affected renderer supplies equivalent restoration after a
refused native change. A different native form value and selection key do not
receive this IR fact.

Native text reconciliation reads accepted state after parent propagation and
avoids equal-value writes that can move the caret. Ordinary successful requests
wait a microtask; Angular uses its afterNextRender boundary because zoneless
parent propagation can occur in a later render task. Callback errors restore
accepted text synchronously before propagating. Composition drafts survive
until compositionend and its final input event; a pending frame reads the latest
accepted state without another callback. File inputs retain their native write
restrictions. React retains composition drafts in a host adapter and uses its
renderer's committed-value restoration. This lowering is removable
when the affected renderer supplies equivalent accepted-value restoration.

### Healthy but duplicated across substrates

Lit static referenced props share the dynamic property-binding path because a
declared variant can disable attribute observation. Passing its literal value as
an HTML attribute leaves the component's default active. This lowering is
removable if every declared target property can be initialized equivalently
through attribute conversion.

| Rule | Lives in | Duplication source | Should live |
|---|---|---|---|
| Boundary `focusout` listener installation | React + Vue substrates (mirrored hand-write) | Substrate hand-writing per framework | Generated from a single IR spec, or codegen'd substrate |

This is acceptable in the short term because the substrate is small and the duplication is mechanical. If the substrate grows beyond ~3 surface kinds, the substrate itself should be generated from the same IR that drives component emission.

### Smells (generic facts encoded as framework-emitter locals)

These rules are not component-specific, but their authority lives in the wrong place. Each should be promoted upstream.

| Rule | Currently lives in | Authority source | Should live in | Follow-up |
|---|---|---|---|---|
| `textContent` binding rendered as child text | Svelte emitter local | DOM semantics: text-node assignment | IR `binding.kind = "text_child"` | CODEGEN-IR-TEXT-CHILD-01 |
| `ARIA_BOOLEANISH_ATTRS` coercion | Svelte emitter local | DOM/ARIA semantics | Shared DOM/ARIA semantics table OR contract projection (`{ "from": "channel:x.value", "projection": "truthy" }`) | CODEGEN-ARIA-PROJECTION-01 |

All five web surface emitters gate on `isPartAnchoredSurface` and consume
`AnchoredSurfacePolicy` from shared `semantics.ts` — attachment and
positioning select the substrate, with no kind allowlists, hardcoded content
roles, or hardcoded `closeOn*` prop maps.
Event-value strategy (button-host toggle vs input-host element-state read)
is likewise shared (`resolveEventValueStrategy` on web; the React Native
emitter applies the same host-aware rule).

### Fabricated semantics (forbidden in emitters)

These patterns encode product semantics inside a framework emitter. They are rejected on sight; each row records why the pattern is wrong and where the authority belongs.

| Forbidden pattern | Why |
|---|---|
| `isImplicitRoleForSvelteElement` (Svelte-only second implicit-role table) | Duplicates `IMPLICIT_ROLES_BY_ELEMENT` from `semantics.ts`. Future readers asking "is this safe to remove?" have two authorities in disagreement. Promote to the central table (CODEGEN-IMPLICIT-ROLES-EXTEND-01) instead. |
| `humanizeForAriaLabel` + auto `aria-label` synthesis on empty buttons | Fabricates accessible names from part names. The contract should declare the label source (`"aria-label": "message:skip"` or `"aria-label": "prop:skipLabel"`) or declare that children must provide one. The emitter has no authority to invent accessible names, and a `literal:` label fails the [localization gate](architecture/localization.md). |
| Auto `aria-selected="false"` on `role="option"` | "Role X requires attribute Y" is generic, but hardcoding `="false"` and locating it in Svelte alone makes it both wrong and parochial. Should be a shared ARIA-required-props table with the value sourced from a channel binding. |
| Overlay-click `<!-- svelte-ignore -->` directives | The product semantics (backdrop has no keyboard equivalent because Escape lives on document) should be derivable from `surface.dismissal: ["outside-click"]` in the contract — and was emitter-local without that derivation. Restore only when the contract derivation is explicit. |
| Tablist `<!-- svelte-ignore -->` directive | Same shape: a Svelte-local suppression for a generic ARIA rule. Should be expressed as "role X is exempt from interactive-focus rule" in a shared a11y table consumed by all framework emitters that have a similar checker. |

Distinct from fabrication: real framework realization law (Svelte grammar rejects `textContent` as an attribute) and generic host-capability facts (event-value extraction, Booleanish coercion) are legitimate emitter knowledge. Where such a fact currently lives in one emitter but is generic, it stands as a temporary exception under the exception protocol, with its promotion target listed in the smells table above.

## How to use this document

Dismissal conjunctions are contract facts: `enabledByAll` names boolean props and is admitted only for overlay clicks. The IR validates the closed grammar and normalizes the names once; `dismissal-gates.ts` owns gate collection and JavaScript default semantics, while backends supply property syntax. Persistent behaviors read live policy properties rather than mount-time snapshots. Static reference attrs carry strings; Boolean and numeric props require typed bindings, and the IR rejects string attrs targeting those types. Native referenced close actions consume normalized close activation, catalog labels, render guards and source-bearing part dimensions through `native-surface-actions.ts`. These rules apply by capability and part/property facts, without component-name checks; they are removable when those facts leave the contract vocabulary. Native reference lowering rejects unsupported inputs rather than accepting inert props.

When adding a new emitter rule, fill in the classification fields. If the rule branches on component identity, do not commit; promote upstream first or mark as a temporary exception with a removal task.

When reviewing emitter code, look for: hardcoded component names, hardcoded prop names that only make sense for one component, framework-local tables that duplicate semantic facts, and silent generation policy inside the admission rail.

When in doubt, ask: "If I rename `Tooltip` to `Hovercard` in the contract, does this rule still apply?" If the answer is "no" or "I don't know," the rule is component-specific and needs to move upstream.
