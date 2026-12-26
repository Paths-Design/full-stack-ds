---
doc_id: ARCH-CONSUMER-PROJECTION-001
authority: architecture
status: active
title: Consumer Projection Doctrine
owner: "@darianrosebrook"
updated: 2026-12-25
governs:
  - docs/normal-form.md
  - docs/architecture/component-layering.md
  - docs/architecture/tokens-architecture.md
  - src/runtime/FrameworkPreview.tsx
  - packages/ds-contracts/a2ui/derive.ts
---

# Consumer Projection Doctrine

FSDS is governed, not prescriptive. Its internal artifacts are strict so its external surfaces can remain boring, stable, and permissive.

A design system should get out of the way of creators. It should not ask consumers to admire its machinery, learn its generator internals, or treat its components as finished product expression. A single brick is intentionally unremarkable; its value is tolerance, repeatability, interoperability, and the ability to disappear into larger compositions.

The system therefore has two different obligations:

1. **Internal discipline.** Contracts validate, token paths resolve, generated CSS partitions structure from resolution, emitters lower semantic IR without component-name lore, and preview/admission surfaces make failures visible.
2. **External permissiveness.** Consumers compose, configure, override, and adapt through admitted surfaces without depending on generated-file internals or forking the system.

The useful boundary is not rigid versus flexible. The useful boundary is **invariant versus degree of freedom**.

## Strict promises, not controlled products

FSDS is strict about what it promises, not about what consumers are allowed to build.

That distinction is load-bearing. Internally, the system needs rigid discipline because those invariants keep FSDS from lying about itself. Generated structure must partition correctly. Token references must resolve. CSS consumer sites must remain stable. Variants should flow through slots. Framework outputs should not reinterpret semantics independently. A2UI should not expose renderer seams as agent capability.

Externally, FSDS should expose stable affordances rather than impose product expression: designed props, constrained props, passthrough attributes, slots, CSS custom properties, semantic tokens, brand and density contexts, composition surfaces, and custom regions where they are explicitly admitted.

Consumers should be able to do what their product requires without forking the system, fighting generated selectors, or depending on private implementation seams.

## Boring at the point of use

FSDS may be sophisticated internally, but its consumer experience should be ordinary. A consumer should be able to choose a component, pass designed props, compose children through documented slots, override stable CSS custom properties, select brand or density context, and move on.

The system should be boring at the point of use, not intellectually trivial in construction. The more complex the machinery, the less dramatic the consumer experience should be. Normal form is not a performance of architectural cleverness; it is a way to make the correct path ordinary.

A consumer should not need to know:

- which framework first proved the component,
- which emitter generated the file,
- how token shards compose,
- how preview middleware boots the framework,
- where generated and custom regions are preserved,
- or which internal primitive realizes the DOM tree.

Those details are architecture, not application authoring surface.

## No leakage into the app

A design system leaks when consumers have to understand internal machinery to accomplish ordinary product work.

If an app team has to know codegen topology, token shard naming, emitter quirks, framework-specific generated seams, or preview-pipeline behavior just to make a page, the system has failed at the consumer boundary. The app should mostly experience FSDS as stable affordances.

No leakage does not mean no override. The app should not depend on internal implementation details, but it must have sanctioned override surfaces. That is the difference between composition and mutation.

- **Composition** uses supported interfaces: props, slots, semantic tokens, component-local CSS variables, density/brand contexts, and documented passthrough.
- **Mutation** reaches inside generated artifacts and rewrites their internal organs.

FSDS should prefer composition. Mutation is sometimes necessary at app boundaries, but it should not be the normal path for ordinary variation.

## Rigid invariants, explicit degrees of freedom

The system must guard itself through rigid discipline. That discipline protects the promises FSDS makes:

- a contract is the semantic authority for a component;
- framework output is realization, not a second source of truth;
- `.css` owns structure and consumer sites;
- `.tokens.css` owns value resolution by scope;
- token `resolvesTo` paths correspond to graph leaves;
- A2UI exposes consumer-facing capability without renderer internals.

But rigidity at the invariant layer must not become rigidity at the consumer layer. Consumers need admitted degrees of freedom:

- designed props for intentional API variation;
- constrained props when a variation is valid only under conditions;
- passthrough attributes where the substrate surface is deliberately forwarded;
- slots and children policies for composition;
- component-local custom properties for per-instance material changes;
- semantic tokens for brand, theme, and density changes;
- app-level CSS when the product must intentionally leave the system's default lane.

A design system that cannot be overridden is too brittle. A design system that can be reshaped anywhere has no contract. FSDS aims for the middle: rigid invariants, explicit degrees of freedom.

A design system should maximize local creative freedom while minimizing global semantic drift. Flexibility without discipline becomes drift. Discipline without flexibility becomes bureaucracy. Bounded permissiveness is the target: consumers vary what should vary while the system guards what must remain invariant for composition to work.

## Mold and material

For ordinary rules the CSS split applies to each declaration. `<Name>.css`
sets ordinary properties, including layout and state-dependent reads.
`<Name>.tokens.css` defines custom properties for the relevant scopes.
A selector can occur in both files. Button’s small modifier supplies
both size-specific property reads and slot values.

Prefer one shared state rule when variants change only the values it
reads. Keep the conditions together when they determine the result jointly.
Switch’s thumb travel depends on both size and checked state. Test the
displacement at each size before merging those rules. Checkbox also
selects on a checked input but has a different indicator.

Consumers should be able to make an admitted change without recreating
an internal selector. Follow the [layering guide](./component-layering.md)
from a public choice to the property it changes. If a value on an ancestor
has no effect, inspect the consuming element and its local defaults before
adding a new override.

## Prop buckets and token layers are admitted openness

The most mature examples of bounded permissiveness in FSDS are prop grouping and token layering.

`designed`, `passthrough`, `constrained`, and `restricted` are not equally open. They make openness explicit:

- `designed` is the intentional product-facing API.
- `constrained` is valid only under named conditions.
- `passthrough` deliberately forwards substrate affordance without making every substrate detail semantic authority.
- `restricted` records what consumers should not depend on.

Likewise, component slots and CSS variables are not arbitrary wet clay. They are named degrees of freedom. Brand and density overrides are not hacks; they are admitted cascade dimensions. Contract validation guards the system, while the runtime CSS surface gives consumers real control.

## Documentation and A2UI are projections, not new authorities

Documentation is the human-facing projection of the contract. A2UI is the agent-facing projection of the contract. Framework previews are realization-facing projections of generated artifacts.

None of these should become a second source of truth.

Documentation may add guidance, caveats, examples, and composition advice. It should not hand-author prop tables, event surfaces, slot inventories, or token claims that can drift from contracts.

A2UI should expose only the surface an agent is allowed to depend on: designed props, valid value kinds, enum domains, events/channels, form participation, usage hints, and children policy. Renderer seams such as `className`, `style`, refs, raw HTML attributes, and function-valued callbacks are not agent capability; they are implementation detail.

Framework previews should boot the real generated packages, not examples that merely resemble them. The preview is evidence that realization still works; it is not product documentation by assertion.

## Prove a promise at the point of use

A consumer promise names an input, its destination and an observable effect.
For a localized control, supply distinctive text and read the accessible name
of the element a keyboard user reaches. An attribute on a wrapper can contain
the right words while the control remains unnamed. For actions, activate the
intended control and check the payload, call count and absence of a sibling
callback. A Chip’s primary action and dismissal are separate promises.

The contract decides who supplies [localized text](localization.md).
A required label remains a direct input under a provider. Compile both a
valid use and one missing that label against the public package. Check the
diagnostic identifies the missing input. For raw custom-element markup,
exercise the actual element before and after its input changes. HTML alone
cannot enforce a TypeScript requirement.

Record which contracts use the [same rule](../codegen-authority.md#find-the-smallest-shared-fix),
which targets emit it and which installed consumers exhibited the effect.
A generated declaration, an accepted build and a successful interaction
answer different questions. Report the narrowest claim supported by the
observations.

## Review test

When adding or changing a surface, ask four questions:

1. **What invariant is protected?** If none, the rule may be bureaucracy.
2. **What degree of freedom is exposed?** If none, the rule may trap consumers.
3. **Can consumers use it without learning internals?** If not, the system is leaking.
4. **Can the system validate or observe drift?** If not, the promise should be documented as a non-claim.

The goal is not maximal control. The goal is reliable composition: keep the system boring enough to use, strict enough to trust, and permissive enough to stay out of the creator's way.
