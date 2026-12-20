---
doc_id: ARCH-ANALYTICAL-RELATION-001
authority: architecture
status: active
title: Typed Analytical Relations and Combinatorial Projection
owner: "@darianrosebrook"
updated: 2026-12-20
governs:
  # Exist after stage 0 / 0.5 (the corpus contract and its integrity checker):
  - packages/ds-contracts/analytical-pack/**
  - packages/ds-codegen/src/analytical/**
  # Exist after stage 1 (the relational structure, the fixtures and their ledger, the engine):
  - packages/ds-contracts/relation.contract.schema.json
  - packages/ds-contracts/analytical-fixtures/**
  # Emitted from the fixture schema by the stage-2 quotient codomain:
  - packages/ds-contracts/quotient-image.schema.json
---

# Typed Analytical Relations and Combinatorial Projection

**Ratification ends at L0–L2.** Stage 2 has an executable derivation algebra
and open coordinate decisions. Bounded enumeration, composition and runtime
experiments can expose missing distinctions while those decisions remain
open. The [implementation snapshot](../current-implementation-snapshot.md)
records the evidence for each consumer.

The [corpus checker](../../packages/ds-codegen/src/analytical/corpus-integrity.ts)
reads the diagnostic catalogue and vocabulary appendix below. The
[relation model](../../packages/ds-codegen/src/analytical/relation-model.ts)
defines the schemas. The [necessity tests](../../packages/ds-codegen/src/analytical/necessity.test.ts)
check the stage-one census against witnesses and removals.
For a proposed derivation, start with the transition in
[OPERATOR_LAWS](../../packages/ds-codegen/src/analytical/derivation.ts).
For a proposed removal, inspect the [erasure plan](../../packages/ds-codegen/src/analytical/erasure-plan.ts),
[closure](../../packages/ds-codegen/src/analytical/closure.ts) and
[final quotient](../../packages/ds-codegen/src/analytical/final-quotient.ts)
together. Each answers a different question about what survives.

It extends `normal-form.md`. Read that first.

The [analytical capability contract](analytical-capability-contract.md) owns the
normative M1–M6 acceptance definitions and their non-waterfall relationship.
Current implementation claims route through the
[implementation snapshot](../current-implementation-snapshot.md); historical
experimental narrative below is not a second current-status ledger.

## The claim

> A chart type is not a primitive. It is a **theorem**: a name for a bundle of preconditions on a typed analytical relation, plus a projection that discharges them. Realization — bars, candles, cells, a nested table, a spoken summary — is a byproduct of the relation's type and a declared perceptual task, not the target the author aims at.

Stated as the inversion it is: the usual pipeline is *pick a chart, then shape the data to fit it*. The proposed pipeline is *type the data, declare the task, then enumerate what the data may legally become*. "Bar chart" is what falls out when a relation admits `{one discrete positional field, one ratio-scaled measure with a meaningful zero}` and a magnitude-comparison task asks for a cartesian projection. If the preconditions fail, the form is not "a poor choice" — it is **ill-typed**, and the system says so with a diagnostic. If the preconditions cannot be decided from what is declared, the form is **unproven**, and the system says which premise is missing.

This is why the substrate cannot be "chart semantics" in the visualization-grammar sense. Grammar-of-graphics systems (Wilkinson; Vega-Lite as its checkable descendant) are more semantic than a chart-component API — they type fields as quantitative / temporal / ordinal / nominal rather than by JS primitive — but their centre of gravity is still the *encoding*. Their data side is thin: no grain, no additivity, no units, no missing-mechanism, no provenance. The semantic-layer lineage (OLAP cubes, Malloy, LookML, MetricFlow) has the measure algebra right and no rendering semantics at all.

The two halves *have* been joined before, and the doctrine is honest about where. Polaris / VizQL (Stolte, Tang, Hanrahan) is a table algebra over a relational cube whose nesting operators yield small multiples and nested tables — the closest lineage to what this doctrine calls `nest` and `facet`. Draco (Moritz et al.) encodes expressiveness and effectiveness constraints as a logic program that enumerates and rejects designs — the closest lineage to the enumerator. Both stop short of what is asked for here: neither carries units and dimensional analysis, per-dimension additivity, a nullability or provenance taxonomy, accessibility as a peer projection, or emission across substrates; and in both the rejection is a solver outcome, not a first-class typed artifact with a named cause. The gap this doctrine occupies is the *conjunction* — relation typing strong enough to reject, a projection algebra strong enough to enumerate and compose, and realization across substrates including non-visual ones — not the bare idea of deriving charts from data.

## What this tests that components and iconography could not

`normal-form.md` names three falsification conditions. The third is:

> A class of compositional systems where the contract cannot be made framework-neutral. If there is a domain where the substrate fundamentally requires per-target semantic interpretation — and not just per-target syntactic translation — then property 4 fails for that class, and the claim must be narrowed.

Analytical relations are the sharpest test of that condition this repository can mount, for a reason that is qualitative rather than a matter of difficulty:

- A **component** contract *describes* one semantic object. Contract-to-realization is 1:N syntactically and 1:1 semantically. The test is whether one description lowers idiomatically to five paradigms.
- An **icon** is a symbol with governed geometry. The test is a pipeline seam: ingested like a token, delivered like a component.
- An **analytical relation** contract must *constrain a space* of semantically distinct admissible realizations rather than describe one. The interesting artifact stops being the emitter and becomes the **admissibility relation itself**. The contract layer moves from a descriptive language to a judgmental one: a relation type inhabits a set of legal projections, and realization is finding a witness.

That is new information about the normal form. It tests whether property 1 (a typed contract owning semantic authority) can carry *constraints*, not just *facts*, and whether property 5 (fail-loud boundaries) can be a type checker rather than a reference checker.

It also carries the sharpest trap. If analytical work is bolted onto the existing contract shape, the result is `BarChart.contract.json` with `variant: "stacked"` — Vega-Lite with fewer features, and nothing learned. The tell that the work is on the right side of the trap is a single invariant: **nothing named after a chart appears below the projection layer.**

### The residue principle

The normal-form thesis has a failure mode of its own: it can become unfalsifiable by pushing every domain downward until "everything is composition." The guard is a narrower claim, adopted here as doctrine:

> Heterogeneous realizations should share **exactly** the semantic structure they genuinely have in common, and no more.

Applied concretely: for each realization family (visual, tabular, navigational, textual) the design must be able to enumerate the **unshared residue** — what that family carries that the substrate does not. An empty residue is a red flag that the substrate has absorbed realization detail; a residue that is nearly everything is a sign the substrate is too thin to matter. The iconography layer already demonstrates the pattern (its README states the emission-ledger substrate is "not icon-shaped"); analytical relations are asked to demonstrate it against a domain where the temptation to over-share is stronger.

The same guard applies *inside* the substrate. A sufficiently rich ontology can describe every bad chart on earth; that does not make it a normal form. A normal form is a compression: a distinction stays only because removing it makes two analytically different states indistinguishable. That is the **axis-necessity** requirement (invariant 15, falsification condition 9).

## Vocabulary

Terms below are used with exactly these meanings. Where a term collides with one already in the docs, the collision is named. The machine-readable term list is the "Vocabulary appendix" at the end; `vocabulary.json` must equal it.

- **Relation** — a typed tuple set with a declared grain.
- **Relational structure** — the authoritative analytical object: one or more named relations, each with a grain (declared relationships between them enter at stage 2). A single relation is the degenerate case. See L1.
- **Grain** — the key set that makes a row unique. Every aggregation, fan-out, and navigation hierarchy is defined relative to it.
- **Field** — a typed column. Carries the full field algebra (below), not a scalar type.
- **Shape** — the form of a field's value (scalar, interval, set, distribution, point), orthogonal to its scale.
- **Dimension / Measure** — a field used to partition versus a field used to aggregate. The distinction is a *role in a derivation*, not a property of the field; a field may be a measure in one view and a dimension in another.
- **Derivation** — a typed operator over relations that yields a relation (filter, aggregate-to-grain, bin, …). Derivations have typing rules.
- **Task** — the perceptual question a view is meant to answer (compare magnitudes, see a distribution, read composition, trace change, inspect topology, follow flow). A task declares the invariants any projection serving it must preserve.
- **Projection** — a coordinate space plus a channel assignment plus the invariants it claims to preserve. This is *relation → geometry*. It is a different sense from the `consumer-projection-doctrine.md` use of "projection" (*contract → consumer-facing view*); both are deterministic derivations from an authority, which is why the same word fits, but they are not the same operation.
- **Combinator** — an operator over projections (`layer`, `facet`, `embed`) with its own typing rule; the reason "combinatorial" means an algebra, not a menu.
- **Realization** — a projection lowered to a substrate: SVG in a web family, React Native, native drawing, Figma vectors, an HTML table, a navigable hierarchy, a text summary.
- **Form** — a *named* point in the projection space ("histogram", "candlestick"). Forms are aliases, never primitives.
- **Judgment** — what the engine returns for an assertion: **admissible**, **illegal** (with a diagnostic), or **unproven** (with an obligation naming the missing premise).
- **Diagnostic** — the *causal* name of an illegality (`REL_*`). Many distinct observations may share one diagnostic; the catalogue below is the set of causes, not the set of cases. **A `REL_*` spelling alone does not imply catalogue membership**: boundary-owned families deliberately sit outside the catalogue and carry no corpus case, and `checkCorpus` does not read them — the derivation boundary's well-formedness refusals (`REL_DERIVATION_INPUT_MISSING`, `REL_DERIVATION_RESULT_NOT_DERIVABLE`, `REL_DERIVATION_CYCLIC`), the qualified source-grain path's `REL_FIELD_BOUNDS_VIOLATED`, whose semantic authority is its `QUALIFIED_DIAG` declaration in `codes.ts` plus the qualified-result contract in `projection.ts` (the corpus-level judge never emits it), and the layer composition boundary's `REL_LAYER_OPERANDS_UNCOREGISTERED`, whose authority is its `COMPOSITION_DIAG` declaration plus the layer co-registration rule in `projection.ts`. The qualified-view capacity refusal `REL_CHANNEL_TRANSFORMATION_UNSUPPORTED` is owned by `CAPACITY` and `readQualifiedPart` in `projection.ts`; its boundary contract is [bounded composite output](analytical-composite-output.md). It does not extend corpus vocabulary or ratify stage 2. Do not re-add a catalogue row for a boundary-owned code to make the documentation symmetric; the location of a code's authority is stated where the code is declared.
- **Case** — one observation in the corpus (`CASE_*`): an assertion, the expected judgment, and the earliest stage that can decide it. Case identity is independent of diagnostic identity.
- **Evidence class** — whether a judgment is decidable from the relation type alone (`schema`) or needs actual rows (`instance`).
- **Pack** — the governed vocabulary the checker consumes: unit dimensions, per-target channel inventories, the form alias catalogue, the corpus. Modelled on Sterling's language packs: authoring source compiled into one governed artifact that the realizer reads, never loose files read at runtime.

## The stack

Each layer owns a class of facts and is forbidden knowledge of the layers above it. The layer numbering is the doctrine; the field lists are the current best guess and are expected to grow exactly the way `ir.ts` grew when React Native arrived — cost landing in the IR, never in a contract escape hatch or an emitter branch. Every axis that survives into the relation schema must earn its place with a necessity witness (invariant 15).

### L0 — Field algebra

A field is not `number | string | Date`. It carries the axes below. The stage-1.5 kernel (`relation-model.ts`) carries exactly the witnessed part of them — transformation class with the cyclic / proportion / index capabilities, key, unit set with per-row units and conversions, temporality (instant · interval), whole, base, additivity (additive · semi-additive over a dimension set · ratio-measure), and the permissions for missing and uncertain observations; every other axis named below is not-yet-admitted and is re-earned, with its own witness, by the stage that first reads it (`removals.json`).

- **Scale** — `nominal` · `ordinal` (with an explicit order, and whether it is total or partial) · **`cyclic`** (with a period: weekday, month, hour, bearing, phase) · `interval` (zero not meaningful: temperature, calendar year) · `ratio` (meaningful zero) · `count` · `proportion` (of a declared whole) · `index` (rebased, with a declared base). Cyclic is its own scale because it is the only one that licenses the angle channel. These eight are **derived aliases**, not primitives (stage 1.5, decision D6): the kernel carries the admissible-transformation class (`transformation`: nominal · ordinal · interval · ratio) and three independent capability claims — `cyclic`, `proportion` (a declared whole is owed), `index` (a declared base is owed) — each with its own necessity witness; `cyclic` decodes to ordinal + cyclic, `proportion` and `index` to ratio + the claim, and `count` to `ratio` (discreteness carries no stage-1 witness and is re-earnable at stage 2). `capabilities.ts` is the decoding, and the stage-1 judgment ledger is reproduced under it byte-for-byte.
- **Shape** — the form of the value, orthogonal to scale: `scalar` · `interval` (a range with declared closure — a price low–high, an age band, a bin) · `set` · `distribution` · `point` (a 2-D or geographic coordinate). Shape is what lets an interval-valued field be a *value* rather than two columns that happen to be related, and it is what a `bin` derivation produces. Uncertainty (below) is metadata *about* a value and stays distinct from an interval-shaped value, which *is* the value.
- **Unit** — a dimension (currency, time, length, mass, dimensionless, …) and a unit, plus a **rate decomposition** for derived quantities: numerator and denominator dimensions, so that a per-capita measure re-derives on rollup instead of being averaged. Two units are commensurable when a declared conversion rate relates them; otherwise incommensurable.
- **Temporality** — `instant` · `interval` (with declared closure: half-open is the default and matters for binning) · `duration`; calendar and timezone; grain (day, week, fiscal quarter).
- **Identity** — whether the field is a key, and at what grain. Keys are not nominal categories even though they look like them, and a key may never be encoded to a non-positional channel or aggregated.
- **Nullability** — a taxonomy, not a boolean: `absent` · `not-applicable` · `censored` (left / right / interval) · `suppressed` (privacy or threshold) · `unknown` · `missing-after-join`. A projection that interpolates across a null, or a derivation that coerces one, must declare the missing mechanism it assumes.
- **Uncertainty** — `none` · `interval` (with level and whether it is a confidence or credible interval) · `distribution` (family and parameters) · `measurement-error` · `rounded` (precision). Dropping declared uncertainty in a derivation or projection is a lossy step and is declared as such.
- **Ordering** — the field's intrinsic order, separated from any *presentation* order derived from a measure. Sorting by a measure is a derivation, not a render option.
- **Provenance** — `observed` · `derived` · `imputed` · **`layout-generated`**. A layout-generated value (a force-simulation coordinate, a tree-layout x, a stacking baseline offset) is barred by type from every positional-meaning claim. This is the axis that stops a realization artifact quietly acquiring semantic standing.

**Type-level and observation-level qualifiers are different facts.** Provenance, nullability, and uncertainty vary row by row in real data: one temperature is observed, the next imputed, another censored, another suppressed, and uncertainty widths differ per reading. The field *type* declares which qualifiers it **permits**; each *observation* carries which qualifier it **has**. A design that makes `provenance: imputed` a whole-column enum either forces columns to be homogeneous or loses exactly the per-observation standing the axis exists to preserve. Stage 1 carries a heterogeneous fixture that kills the column-level design on contact, and this is why several judgments have `instance` evidence class: the type says what *may* be present, the rows say what *is*. At stage 1.5 the observation carries value, unit and null kind (`absent` · `censored`), and the field's `permits` carries the type-level half of nullability and uncertainty; observation-level provenance and uncertainty, and the finer null kinds, are not-yet-admitted until stage 3 and stage 2 respectively re-earn them.

### L1 — Relational structure and grain

The authoritative object is a **relational structure**: one or more named relations, each with a declared grain. Declared relationships between them (foreign keys; node-to-edge incidence, with cardinality) are read only under joins and are not-yet-admitted until stage 2 earns them; the stage-1.5 kernel witnesses grain per relation. A single relation is the degenerate structure with one member. This is a position, not merely a question, because the probes force it: an OHLC series is one relation; a nested hierarchy is a relation whose parent field permits a null (the root); a graph is a node relation *and* an edge relation, and an isolated node cannot be represented by edges alone without either dropping it or denormalizing node attributes into edge rows. A schema that assumes exactly one flat relation would make the graph adversary a breaking change that was visible from day one. Stage 1's pre-schema recon confirms the position by expressing all four probes without a chart-specific field; if it cannot, the primitive is wrong and the recon says how.

From grain the checker derives what is a duplicate, what is a fan-out under a join, what "aggregate" means, and — later — the navigation hierarchy of the accessible projection. Grain may be declared **unknown**; that is a value, not an error, and it makes grain-dependent judgments *unproven* with `grain:declared` as the obligation, rather than blocking (see "What makes it checkable").

### L2 — Measures and aggregability

A measure is a field plus an aggregation semigroup (sum, mean, count, min, max, …) plus **per-dimension additivity**: `additive` · `semi-additive` over a named dimension set · `ratio-measure`. Inventory balance sums over product and averages over time; a sum of it along time — as an aggregate or as a stack, the cause is the same — is a lie the checker can name. A ratio measure combined by sum or mean is `REL_RATIO_MEASURE_AVERAGED`, not a rendering choice; its numerator and denominator, and re-derivation at a declared target grain, enter at stage 2 (at stage 1.5 a rollup is not distinguishable from an aggregate, and `non-additive` from `additive`: neither carries a witness).

### L3 — View algebra

Operators closed over relational structures, each with a typing rule. The initial set: `filter`, `project`, `aggregate-to-grain`, `bin`, `window` / `rank`, `pivot` / `unpivot`, `join` (with declared cardinality), `partition` (faceting, small multiples), `nest` (hierarchies: nested tables, treemaps), `graph` (node relation + edge relation + directedness + whether flow is conserved), `normalize` (to a declared whole), `sort` (a derivation, never a render option), `domain` (an explicit domain re-declaration). Two illustrative rules:

- `bin` takes a `ratio` or `interval` field and yields an `interval`-shaped field and a `count` measure; if bin widths are unequal, the dependent measure is *density*, and a projection that encodes the count to length is ill-typed.
- `graph` with `flow: conserved` requires the edge measure to satisfy conservation at every non-terminal node, or to declare leakage. Conservation is an *instance* fact: declared without rows, it is unproven.

Every derivation is classified into one of five kinds, and the kind is part of the derivation's type: **truth-preserving reorganization** (pivot, sort by intrinsic order) · **meaning-producing derivation** (aggregate, bin, rank — yields new claims) · **lossy but admissible** (dropping uncertainty, sampling, top-N with declared remainder) · **perceptual-only** (no analytical standing: jitter, label collision avoidance, colour ramp choice) · **illegal** for the structure presented. The classification is what lets a downstream consumer know which steps changed what may be inferred.

### L3.5 — Task

A task is declared, not inferred. Each task names the invariants any projection serving it must preserve:

| Task | Must preserve |
|---|---|
| magnitude-comparison | ratio comparability → zero baseline on the length/position channel |
| composition | exhaustive, mutually exclusive partition; additivity over the partition dimension |
| distribution | interval-shaped domain; density under unequal bins; declared closure |
| change-over-time | intrinsic temporal order; declared interpolation policy across nulls |
| correlation | two positional channels each carrying a ratio or interval field; no layout-generated position |
| ranking | a total order; presentation order equals the ranked order |
| topology | connection channel; position declared non-meaningful |
| flow | conservation or declared leakage; directedness |
| lookup-rollup | grain-respecting subtotal derivation (nested tables) |
| trend | intrinsic order and direction only; no baseline claim |

Preconditions are indexed by task, not by form. The same relation can serve a comparison task legally and a composition task illegally without changing a byte of data.

**A declared task cannot disavow what the encoding asserts.** If obligations flowed only from the declared task, an author could make a truncated-baseline length encoding legal by declaring the task as `lookup-rollup`. Admissibility is therefore the *intersection* of two directions: the task declares the claims a projection must support, and the projection's channel structure *induces* claims that cannot be renounced — a length channel asserts magnitude comparability whether or not the author says so. A task can demand more of a projection; it cannot erase semantics the encoding creates. This is `REL_TASK_UNDERSTATED_ENCODING_CLAIM` and falsification condition 10.

### L4 — Projection

A projection is a point in a product space:

`coordinate space × channel assignment × preserved invariants`

- **Coordinate spaces** — `cartesian` · `polar` (angle carries cyclic order; radius carries ratio) · `tabular` (row/column cells) · `lane` (temporal lanes, one per series) · `geographic` (with a declared map projection; area comparison requires an equal-area one) · `containment` (nesting) · `non-metric` (layout-generated position; position carries no claim).
- **Channels with declared capacity** — `position` (ordinal through ratio) · `length` (ratio; requires a zero baseline for ratio claims) · `area` (ratio only; never interval) · `angle` (cyclic only, or arcs of a declared whole) · `hue` (nominal only; cannot carry order) · `luminance` (ordinal / ratio, sequential; diverging requires a declared midpoint) · `shape` / `texture` (nominal) · `connection` (topology) · `containment` (hierarchy) · `order` (ordinal) · `text` (anything, at the cost of preattentive reading).

Channel capacity is a **type rule**, distinct from perceptual effectiveness ranking (Cleveland–McGill and successors). "Hue cannot carry order" is a licensing fact; "position is read more accurately than area" is a preference. The checker enforces the first and may advise on the second. Conflating them makes taste look like type checking.

A **form** is an alias for a region of this space. Forms live in the pack's alias catalogue and are derived, never authored as primitives.

#### Projection combinators

The product space above is the space of *atomic* projections. "Combinatorial" has to mean more than a product of choices: projections compose, and the composition has typing rules of its own.

- **`layer`** — several atomic projections over one coordinate space with **shared scales**. A range mark for low–high under a range mark for open–close is a layer; so is a line with its uncertainty band. Layers declare scale sharing per channel; an unshared positional scale inside one coordinate space is the general form of the dual-axis illegality. Annotations — a target line, a threshold band, an event marker — are *relations* (often single-row) layered in, not decorations: a target line has a unit and must be commensurable with the axis it sits on. Both are one cause, `REL_UNIT_INCOMMENSURABLE_SHARED_SCALE`, observed twice.
- **`facet`** — repeat a projection over a `partition`, with a declared scale policy (`shared` or `free`) per channel. Free scales trade comparability for resolution; that trade is a claim, and leaving the policy undeclared is ill-typed.
- **`embed`** — a projection as the value of a cell in a `tabular` projection (a trend line or a micro-bar inside a nested table). The embedded projection is typed against the cell's **channel budget**: with position only and no baseline or axis it can serve a *trend* task and cannot serve a *magnitude comparison* task. This is what "nested tables" most often means in practice, and it is where the tabular oracle and a visual projection meet in one artifact.

**Admissibility is compositional.** The legality of a composite is derived from the legality of its parts plus the combinator's rule, never from a whole-composite special case. If a composite ever needs a precondition that cannot be written as a rule on the combinator, the algebra is wrong. This is the strongest form of the doctrine's compositional claim and is stated as invariant 13.

**Interaction is derivation.** A brush is a `filter` driven by input; a hover is the textual projection of one tuple; a zoom is a `domain` re-declaration; a selection is a `partition`. Interactions bind to the same behaviour channels components use (`BehaviorIR.normalizedChannels`) and are typed as derivation + projection, not as a realization feature. Deferred to stage 4b and recorded here so the first visual emitter does not invent it.

### L5 — Realization targets

- **Visual** — per web family (SVG in the DOM, so the existing a11y tree and runtime rails still apply), React Native, native drawing, Figma vectors.
- **Tabular** — the complete relational structure as a typed relational serialization, rendered as one or more coordinated HTML/native tables. This is the **lore oracle** (below). It is lossless with respect to the structure and non-navigable at scale by design.
- **Navigational** — a hierarchy derived from grain and ordering for keyboard and screen-reader traversal. Lossy by declaration: it summarizes, groups, and drills. Semantic conservation does not require structural conservation; a 10,000-cell grid does not expose 10,000 nodes.
- **Textual** — a structured summary derived from the task (extrema, trend, share). Not free prose.
- Sonification and tactile are named as future targets so the design does not accidentally assume the visual channel.

## What makes it checkable

Three engines carry the "more legal than syntacto-semantics" claim. Their violations are arithmetic, not judgments.

1. **Meaningfulness under admissible transformation** (Stevens; Luce / Narens). A statistic is meaningful only if its truth value is invariant under the transformations the scale admits. Mean of an ordinal is not. Sum of an interval-scaled field is not. Ratio comparison on an interval scale is not — 20 °C is not "twice" 10 °C. A truncated baseline is a claim that the reader is comparing *differences*, not *ratios*, which makes **the baseline a contract-level fact, not a style token**.
2. **Grain × additivity.** Average-of-averages, double-counted fan-out, sums and stacks of semi-additives, subtotals that do not respect grain, proportions of different wholes added, pies over non-exhaustive or overlapping parts.
3. **Dimensional analysis.** Incommensurable scales shared by marks or annotations, summing across currencies without a declared rate, ratio-of-ratio rollups, index fields without a base.

A fourth, **channel capacity**, is type-shaped but perceptual in origin; it is enforced as a licence (hue cannot carry order; area cannot carry interval; angle requires cyclic) and it is where "never distinguish by colour alone" *falls out* — if hue is nominal-capacity and the distinction must survive, redundant encoding is forced by the type, not by a lint rule. The corpus attributes each case to one of eight engines; the other four (provenance, task-invariant, derivation-typing, declaration-missing) name where the fact lives rather than a separate mathematics.

**Judgments are three-valued.** For every assertion the engine returns exactly one of:

- **admissible** — every precondition discharged from the evidence available;
- **illegal** — a precondition is violated, with the causal diagnostic (`REL_*`);
- **unproven** — a precondition is neither discharged nor violated because a premise is missing, with the premise carried as an **obligation** (a vocabulary term: `grain:declared`, `unit:commensurable`, `invariant:positive-domain`, …).

Two different questions hide behind "type checking," and the corpus records which one each case asks: *is this operation legal for values of this declared type?* (evidence class `schema`) and *do these actual observations satisfy the premises that make it legal?* (evidence class `instance`). A log transform on a ratio field is admissible on a positive domain and undefined at zero; without rows the judgment is unproven, with rows containing zero it is illegal, with rows that are all positive it is admissible. A schema that hardens around facts it cannot know will either over-reject or lie; the split is a stage-1 obligation, even though the concrete cross-target witness transport (decision D4) is deferred.

## Combinatorial projection

The user-facing consequence of the stack: given a relation and a task, the admissible projection set is **enumerable**. The catalogue of named forms is a human lookup over that set; it is not the set.

Worked decompositions, written so that no form name appears in the preconditions:

- **Discrete positional + ratio length, cartesian, comparison task.** Preconditions: one nominal/ordinal field; one ratio measure; zero baseline. *Colloquially:* bar.
- **… + `partition` to `order` along the length channel.** Adds: additivity over the partition dimension; exhaustive, exclusive parts. *Colloquially:* stacked bar. A `normalize` derivation adds: proportion-of-declared-whole. *Colloquially:* 100% stacked.
- **Temporal field → position; `partition → order`; measure → thickness (length); baseline `layout-generated`.** Preconditions: additivity over the partition; a non-negative measure or a declared negative split; thickness is readable, absolute position is not — the baseline offset is a layout artifact and carries no claim. *Colloquially:* streamgraph. Unrelated to the graph case below anywhere under L4, which is the point of listing both.
- **`bin` on a ratio field → interval → position-extent; count (or density) → length.** Preconditions: closure declared; density if unequal. *Colloquially:* histogram.
- **Proportion → angle, polar, composition task.** Preconditions: exhaustive, exclusive, ratio, declared whole. *Colloquially:* pie. Note the angle channel is licensed here by the *composition* invariant (arcs of a whole), not by cyclic order — the two licences are distinct and the pack records which applies.
- **Two dimensions → row/column, one measure → luminance, tabular.** Preconditions: near-complete grid or declared sparsity; sequential scale, or diverging with a declared midpoint. *Colloquially:* heat map.
- **Temporal-interval grain; four co-registered ratio measures under the invariant `low ≤ {open, close} ≤ high`; lane coordinate; two layered range marks; a derived nominal (`close ≥ open`) → hue.** *Colloquially:* candlestick. Nothing below L4 knows the word.
- **`nest` over a hierarchy; measures → text; subtotals by `aggregate-to-grain` respecting additivity; containment coordinate.** *Colloquially:* nested table.
- **`graph`; edges → connection; position `layout-generated`, coordinate `non-metric`; topology task.** The projection must *decline* to make a positional claim. *Colloquially:* force-directed graph.
- **Cyclic field → angle; measure → radius; polar.** Preconditions: the angular field's scale is `cyclic`. A nominal field here is `REL_CYCLIC_ANGLE_NONCYCLIC`. *Colloquially:* radial / polar bar.

Requesting a form is therefore an *assertion of its preconditions*. The system discharges them and emits, fails and names the precondition, or reports the premise it cannot yet decide. Unnamed legal projections exist and are first-class; a form name is a convenience for humans and for the alias catalogue, and that is all.

## Semantic facts that are not style

Each of the following is a claim about the data and belongs in the relation/task/projection contract, never in a token or a style sidecar:

baseline (zero or truncated) · sort order and its source (intrinsic vs by-measure) · binning policy and closure · missing mechanism assumed by interpolation or coercion · axis transform (log, sqrt) · normalization (to a declared whole) · stacking order · diverging-scale midpoint · dual-axis pairing · index base · sampling or top-N with remainder · uncertainty dropped · declared domain extent (a fixed axis range for cross-view comparability) · facet scale policy · layer scale sharing · map projection.

Colour ramps, mark thickness, label typography, animation, and spacing *are* style and flow through the existing token graph. The boundary is: if changing it changes what a careful reader may infer, it is semantic.

## Accessibility as a peer projection

If the substrate is a typed relation and the chart is a projection, then the accessible table is not an *alternative* to the chart — it is a sibling projection from the same authority, and it is the least lossy one. That yields the strongest structural oracle in the design:

> **The lore oracle.** Every fact asserted by a visual projection must be recoverable from the tabular projection of the same structure and derivation. A visual assertion that cannot be so recovered is a fact the substrate did not carry — the emitter invented lore.

This is `codegen-authority.md`'s "no per-component lore in emitters" invariant transposed to a domain where it has a mechanical check.

The navigational projection is a second, distinct a11y target. Its hierarchy derives from grain (levels), its traversal order from declared ordering (so a by-measure sort in the visual must be a declared derivation the navigation also consumes — otherwise `REL_ORDER_TRAVERSAL_MISMATCH`), and its announced values from units. It is lossy by declaration, which is correct: semantic conservation does not imply structural conservation.

What is mechanically checkable today, and therefore gateable: contrast between adjacent categorical encodings; non-colour-only distinction (derived from channel capacity); accessible name and description derived from task and relation, never separately authored; keyboard operability derived from grain; target size for interactive marks. What is **not** available: an ARIA ontology for analytical forms *in general*. WAI-ARIA Graphics Module 1.0 provides `graphics-document`, `graphics-object`, and `graphics-symbol` and nothing form-specific; the W3C SVG Accessibility Task Force's chart-role proposals (`chart`, `dataset`, `datapoint`, `axis`, `legend`, …) were never standardized. The one coordinate space where the platform *is* prescriptive is `tabular`: native table semantics and the ARIA `table` / `grid` roles carry row and column structure, header scope, spans, indices, counts, and sort state (`aria-sort`, `aria-rowindex`, `aria-colindex`, `aria-rowspan`), and the IR already models the native attributes (`NativeTableAttr` in `ir.ts`). That asymmetry is a second reason the tabular projection is the oracle: it is the one realization whose accessible structure is fully specified by the substrate rather than derived by this design. The honest claim is *a11y realization is a peer target with declared coverage*, not *accessible charts*.

**The obligations are in the oracle before the machinery exists.** Eleven corpus cases — five conservation families over `projection` terms — are authored against external standards and carry no engine rule at any stage yet. Two are stage 2 (a peer that aggregates to a different target grain; a derivation that discards nesting membership before any projection is chosen: both are decided by the derivation, not the realization), seven are stage 3, two are stage 5. This ordering is deliberate. If accessibility arrives after the projection space is designed, it becomes something the encoding model accommodates; arriving before, it is a constraint the model must satisfy, and a channel algebra that can only express them by naming an accessibility technology has been falsified rather than extended. The cases are stated over projections in general because that is what they are about — the same causes are violated by exports and by summaries with no assistive technology anywhere in view. The standards are cited as `source` on each case, with their normative-versus-advisory status recorded, and they are evidence for the obligation, never vocabulary in the relation.

## The semantic pack

The Sterling analogy is precise in one respect and should be held to it: the **engine** is shared and fixed; the **pack** is governed vocabulary the engine consumes.

- **Engine** (in codegen, deterministic, no I/O — property 2): the field algebra, the derivation typing rules, the three checkability engines, the three-valued judgment, the enumerator. These are axioms and mathematics; they are not configurable per pack.
- **Pack** (authoring source under contracts, compiled to one governed artifact the engine reads — never loose files at runtime): unit dimensions and conversion declarations; **per-target channel inventories with capacities** (a Figma target has no hover; a sonification target has pitch and not hue; a monochrome print target has luminance and texture but no hue — the inventory is what makes "cross-substrate" mean something); the form alias catalogue; the corpus with expected judgments.
- **Policy** (pack content, optional): house rules that *narrow* the engine's admissible set — always a zero baseline, no angle encoding of proportions, a fixed categorical hue budget. Policy may only remove forms; it may never license one the engine rejects. This is the analogue of Sterling's `realization_policy`: a realization preference the realizer honours, subordinate to the grammar.

The pack is content-addressed and admitted the way generated artifacts are admitted today: a stale or hand-edited pack is a rail failure, not a warning.

## Design invariants

These are the invariants the slices are asked to encode structurally. Each names the failure it prevents.

1. **No form name below L4.** No contract field, IR fact, derivation, or diagnostic refers to a chart type. Prevents the emitter becoming the authoring layer (the `BarChart.contract.json` trap).
2. **Forms are derived aliases.** The catalogue is generated from the projection space and the pack; it is never a source of truth. Prevents the catalogue re-becoming a primitive set.
3. **The tabular projection is the lore oracle.** Every visual assertion is recoverable from it. Prevents invented facts.
4. **Layout-generated values carry no positional claim.** Enforced by provenance type. Prevents realization artifacts acquiring semantic standing.
5. **Semantic facts are not style.** The list above lives in the contract; tokens carry only what does not change inference. Prevents the token graph laundering claims.
6. **Rejection is a first-class artifact.** The checker can say no, with a typed `REL_*` diagnostic naming the causal fact. Prevents a decorative type system.
7. **Unproven preconditions narrow, they do not block.** Unknown grain, untyped units, undeclared closure each remove forms from the admissible set and are ledgered, in the same two-directional ratchet the styling and a11y realization audits use. Prevents fail-closed unusability and prevents silent permissiveness alike.
8. **Non-empty, enumerable residue per family.** Each realization family lists what it carries that the substrate does not. Prevents unfalsifiability.
9. **Rail binds the projection program, not pixels.** Scale domains, label placement, and binning are data-dependent; determinism is claimed for the derivation and the projection, not the rendered image. Prevents over-claiming what the admission rail proves.
10. **A11y projections are derived, never authored beside the visual.** Name, description, table, navigation, and announced values all come from relation + task. Prevents a second interpretation of the data.
11. **Emitters do last-mile syntax only.** Same as components: an emitter reading a relation field is a sign the IR is missing a derivation. Prevents per-target semantic interpretation — which is exactly normal-form falsification condition 3, and exactly what this domain is expected to pressure hardest.
12. **The relation type lives in the contract; rows arrive at runtime with a conformance witness.** Prevents the contract describing data the runtime never checks.
13. **Admissibility is compositional.** The legality of a layered, faceted, or embedded projection is derived from its parts and the combinator's rule; no composite carries a special case. Prevents the projection algebra collapsing back into a catalogue of composite forms.
14. **Case identity is not diagnostic identity.** The corpus names observations (`CASE_*`) separately from causes (`REL_*`), and at least one cause is shared by independent observations. Prevents the distinct-diagnostic metric from being satisfied by row count; an engine that names a diagnostic per case is overfitting, not partitioning.
15. **Every retained axis has a necessity witness.** For each L0–L2 axis in the relation schema there is a discriminating pair — the same structure in every represented coordinate except that axis, whose legality or derived meaning differs. Prevents data for data's sake: an ontology that can describe every bad chart is not thereby a normal form.
16. **Judgments are three-valued and evidence-classed.** Admissible, illegal with diagnostic, or unproven with obligation; each judgment says whether it needed rows. Prevents a schema hardening around facts it cannot know, and prevents "unproven" existing only in prose.
17. **A distinction is counted once.** An enum leaf and its member pairs describe one value space: for a `k`-member enum the census emits the leaf plus C(k,2) member pairs against a distinction space of rank k−1. **The measurement over all eleven enum leaves settles the direction, and it is stronger than the k=2 case that exposed it:** `footprint(leaf)` is exactly `{leaf}` together with every one of its member pairs, and each pair's footprint is only itself — so erasing the leaf destroys everything erasing any pair destroys, while no pair subsumes the leaf. The leaf is the COARSEST coordinate of its enum and its necessity is IMPLIED by any single member pair; it carries no independent degree of freedom, only the name for *this value is determined at all*. **The decided factoring is that the member pairs are the primitive distinctions and the bare leaf is `required-derived-vocabulary`** — which is what the subtraction policy's `tagIsNotTheChoice` and `reportingVocabulary` probes already describe, and the answer to the `kindInterpretation.openQuestion` this document left open for `relation.derivedBy.kind`. At k=2 the leaf and its sole pair additionally coincide at the specimen level, which the footprint rules correctly decline to claim, because claiming it would make them read enum arity while the census is the single reader of the schema. **The filing follows the accounting mode, not the other way round.** Re-filing from the witness alone cannot work: it leaves the leaf unratified, and the evidence machinery's three guarantees — a suspension points at a current failure, a suspension re-derives when acceptance moves, and every historical loss is ledgered — are jointly unsatisfiable for that coordinate, because the failing witness IS the record of its loss. A ledger of *misattributed* witnesses is refused on the same ground and is not the mechanism: `C4b` requires a suspension to re-derive under a weakened acceptance boundary rather than be handed back as a stored fact, and a misattributed coordinate has no witness at all, so no boundary makes it hold. The ledger models evidence *invalidated*, not evidence that was never valid. **`required-derived-vocabulary` is the fourth accounting mode.** `experiments.ts` names it and the subtraction's `dispositions` glossary defines it; `CurrentSupport` carries `retained` alongside the three evidence classes, `accountedBy` unions it, and `evidenceStanding` reports `holding` via `required-derived-vocabulary`. Both halves are load-bearing: accounted, or the coordinate is an orphan; not ratified, or a name an external authority governs reads as a necessity claim. With only the three evidence classes a retained coordinate reads as unsupported and its loss is filed as unexplained, which is why the census is not the first place to change — `CurrentSupport` is. **The k=2 instance is decided and recorded.** `subtraction-stage2-enum-leaf.json` retains `field.temporality.kind` against its sole member pair, and the misattributed witness is re-pointed at `field.temporality#present` — the coordinate it actually measures — where `checkWitness` holds with no failure. **A presence witness is composite by construction**, and re-pointing one makes that measurable: erasing a holder's existence takes its whole subtree, so the witness destroys `field.temporality.grain`, `field.temporality.kind` and their pairs as well. That is the first `over-erasing` verdict the witness audit records, and exactly the shape its vocabulary reserves for a closure or an explicitly composite proposition; whether the presence family belongs to closures rather than to primitive witnesses is open. Prevents a normal form that counts one distinction twice and then demands a witness for each copy.

18. **A coordinate is emitted only where the declaration carries the fact that distinguishes it from its encoding.** The necessity census derives its propositions from the emitted declaration's SHAPE, and shape alone does not say whether a sequence's order is semantic, whether a required child's presence is independent, or which branch a payload belongs to. Two classes have measured the cost. The `#present` cross-terms on required children: thirteen discriminator member-absences that were three holder-presence facts, fixed by reading `optional.self`/`optional.holder` instead of ancestry. And `#order` on set-valued name lists, where the declaration is a JSON array standing in for a set: permuting each list at its own slot showed `project.keep` and `structure.peers[]` never move a judgment over any committed instance while `nest.levels` does, and the five plain name-list declarations were shape-identical (`{minItems, type: array, items: {$ref: name}}`) so nothing in the emitted schema could tell the census which was which. **Both are now fixed by the same pattern: the declaration carries the fact and the walk refuses to guess.** Every name list states `x-fsds-sequence: "set" | "ordered"`, `listFacets` throws on one that states neither, and the five set-valued order facets left the kernel with `representation-artifact` verdicts while `levels` and `toGrain` kept theirs. The requirement is on the DECLARATION — set versus sequence, optionality, branch identity — and the general form is not "the walk should be cleverer": where the fact is absent the coordinate is a proposition nothing can adjudicate, and it is not repaired by adding corpus the coordinate's own erasure cannot reach.

### Recovering an enum under invariant 17

One necessary contrast establishes that deleting the entire value loses a
distinction. Recovering the actual member requires a separate check.
The verdict declaration `retained-member-pairs(leaf)` binds the named enum
to its live retained member pairs. The final quotient reads each pair at
the same location as the leaf. Each pair identifies its two members and
reports every other member as `other`. The joint readings must distinguish
every declared member, including those absent from the specimens. For
example, a comparison of aggregate and join alone cannot distinguish bin
from normalize. A binary enum needs only its single contrast.

This check concerns value recovery within the current quotient. Retained
coordinates can still await adjudication. Ratification also requires the
subtraction and closure checks.

### A distinction must survive at the result that uses it

Consider two named results with grain `[a,b]`. One comes from a join
and the other from nesting in the order `a`, then `b`. Always take
the subtotal from the first result. Exchange the operators between
the results while keeping the names fixed. The set of operators stays
the same. The subtotal to `[b]` violates the hierarchy prefix rule
only when the first result is nested. Subtotaling to `[a]` is the
control in both orders.

The [subtotal experiment](../../scripts/analytical-inventory/hierarchy/subtotal-swap.mjs)
checks those schema judgments and compares two sets of readings. The
current set distinguishes the exchange. With unresolved readings and
direct derived vocabulary withheld, the grounded corpus still separates
while the exchanged pair collapses. This is a hypothetical reduction.
It neither changes a ledger nor establishes that any one pair is necessary.
Run it from the repository root with
`node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/hierarchy/subtotal-swap.mjs`.

When proposing a smaller basis, check three claims separately.

1. Recover each declared value at its own occurrence. A locator that
   first selects by operator already depends on the operator tag.
   Withholding a direct reading leaves such dependencies in place.
2. Keep every independently witnessed distinction. A set that recovers
   the alphabet can still discard a ratified primitive.
3. Compare grounded outcomes under the joint removal and test an
   unfamiliar exchange with fixed names and a downstream consequence.
   Once a case guides a rule change, keep it as a regression and reserve
   a fresh case for the next generalization claim.

### What a successful comparison can establish

A [period comparison](analytical-composite-output.md#compare-readings-without-a-summary-host)
can preserve every supplied binding while leaving the necessity of its
representation open. To test necessity, identify what else disappears
when a proposed distinction is erased.

For example, inspect `relation.derivedBy.kind:project~graph` in the
[closure ledger](../../packages/ds-contracts/analytical-fixtures/closures-stage2.json).
Making the branch payloads alike forgets which fields supply the graph's
source and target. Either binding can change a flow judgment on its own.
A collision after deleting those bindings along with the operator tag
cannot tell us which deletion caused the loss.

Use the following checks before proposing a verdict.

1. Read the stimulus receipt for the exact occurrence and cause. A held
   receipt supports that association. It does not discharge the dependencies
   of the erasure.
2. Run `pnpm run analytical:closures` and inspect the affected coordinates.
   Follow each to the [witnesses](../../packages/ds-contracts/analytical-fixtures/witnesses.json)
   and [erasure footprints](../../packages/ds-contracts/analytical-fixtures/erasure-footprints.json).
   Even a witness naming one coordinate may erase a sibling. For example,
   erasing nest level incidence also erases level order. The
   [support rules](../../packages/ds-codegen/src/analytical/support.ts)
   distinguish that case from erasing only a fact's own refinements.
3. If a required normalization erases an independently witnessed fact,
   preserve that witness. Seek a comparison that isolates the proposed
   distinction or test whether the operator and its arguments must be
   represented together. More examples of the same joint deletion cannot
   settle the question.

Run `pnpm run analytical:closures:gate` and `pnpm run analytical:subtraction:gate`
for the closure and verdict requirements. The final quotient can separate
the grounded corpus with unresolved coordinates still available to it.

### Which result failed?

The [operator experiment](../../scripts/analytical-inventory/operator-recovery/replay.mjs)
asks which information identifies an operator after withholding its tag.
Run it from the repository root with
`node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/operator-recovery/replay.mjs`.

An argument's role carries information. The same list of field names can
mean a target grain, hierarchy levels or fields to keep. Consistently
renaming those roles preserves the distinction. Retaining only the list
loses it. Conversely, a bin with no boundary convention and a normalization
can have identical named arguments. The replay preserves their explicit
contrast at the result that owns the arguments. It tests recovery of valid
declarations, not admission of arbitrary untagged data.

Read the `subtotals` cases in the JSON output together.

* `all` requests the same subtotal from every result. Exchanging the
  operators moves the error to another subtotal. The status and code set
  stay fixed. The [outcome comparison](../../packages/ds-codegen/src/analytical/final-quotient.ts)
  skips equal outcomes, so inspect the subject in each canonical judgment.
* `one` keeps a single request. The same exchange can change legality,
  making the distinction visible even to the status and code comparison.
* `control` keeps a legal hierarchy prefix. No subtotal should fail.

The reduced reading set is a sensitivity control. It withholds unresolved
coordinates and required derived vocabulary. A loss under that intervention
does not establish a failure of the live basis or identify a unique repair.
Any proposed replacement must preserve the result association as well as
the arguments. A locator that filters on the missing tag cannot show how
to reconstruct it.

## Judgment conservation across projections

Invariant 13 makes admissibility compositional. This section states what
composition must PRESERVE, because a judgment can be correct where it is produced
and cease to be justified when a later consumer receives fewer premises or a
lossy summary. It refines the rejection, uncertainty, scope and evidence-classed
commitments above rather than adding a new axis.

**A judgment belongs to a complete question.** An analytical judgment is about an
object *under a request, evidence and scope*; it is not an unconditional attribute
attached to a topology. The same program shape may be lawful for one partition,
contradicted for another, and unproven without one. A consumer must therefore
receive the complete request, receive a qualified result bound to it, or
explicitly lack standing to decide. A cache or recorded verdict is bound to the
premises that can change its answer. A composite reader may not certify an atomic
operand using fewer conditions than atomic admission requires. A changed
analytical choice is a changed question even when the rendered shape would be
identical.

Not every datum must travel everywhere: a binding may be RECOVERABLE from
admitted authority. But recoverable means uniquely determined within the
supported domain, never guessed because the current fixture happens to contain one
plausible field. **Carrying the spelling of a premise does not establish its
applicability** — a complete request includes the bindings that give its premises
meaning.

**A summary is sufficient for particular consumers, not sufficient in itself.**
Let `S` be a summary and `J_C` the decision a permitted consumer `C` must make:

> `S(a) = S(b)` implies `J_C(a) = J_C(b)`.

When two inputs require different decisions under a permitted consumer, that
consumer's summaries must distinguish them. This is a criterion for
*decision-sufficient* summarization, and it answers design questions before
implementation: a representative may be exposed only once the relationship making
it representative is established; a count is insufficient for a consumer that must
distinguish identities; a channel list is insufficient for one that must know
which channels share a scale; an audit record is insufficient if the actual parent
consumes only a reduced object that lost the facts.

The alternative — carrying every raw input to every consumer — avoids some losses
and reopens interpretation in each consumer, which is what the shared-authority
architecture exists to prevent. The desired object is neither all raw data nor a
few convenient flags but a **bounded semantic interface sufficient for the
declared downstream questions**. A conservative summary may instead force a
consumer to return unproven; that does not complete a capability that promises the
lost distinction.

**Conflict and uncertainty attach to a claim, its participating operands, and its
scope — not to an unqualified global taint.** That kilograms and seconds coexist
is a fact; that they must share one quantitative scale is an additional
relationship. The same panels may therefore be lawful under a policy that declines
the cross-panel claim and unlawful under one that makes it. A policy may change
which claim is made; it may not erase a violated premise while leaving the claim
unchanged. The same shape governs population, alignment and ordering: different
populations or orders are not intrinsically illegal, and become a problem when a
task or composition asserts a relationship they do not satisfy.

**The proof obligation follows the quantifier.** For a common-scale condition,
establishment requires the applicable universal — every relevant pair compatible —
while refutation requires only an applicable witness, one incompatible pair. If no
incompatible pair is established but a required relationship is unknown, the
justified answer is unproven; if a known incompatible pair exists, an unrelated
missing declaration cannot undo it. Representative-based comparison is an
optimization that must be justified: it is safe only where an established
representative and the applicable relation make it equivalent to the required
condition. The same analysis fixes the downstream controls — coverage needs
evidence over the required universe rather than several matching observations;
exclusivity, uniqueness and order correspondence are each refuted by a single
applicable witness, with domain and applicability still supplied by the analytical
contract.

**A projection may simplify presentation, but it must not strengthen, weaken or
replace an analytical conclusion merely by discarding its grounds.** A composite
may derive a new claim from its operands and its rule; conservation requires that
the new claim's premises be established, not that every consumer display every
diagnostic. "Nothing was retained", "the request is not implemented", "a premise
is missing" and "the candidates contradict established facts" permit the same
empty result and require different next actions, so a projection that keeps only
the empty result has lost information its consumer needs.

**An intervention establishes nothing about a dependency unless it reaches the
source the tested consumer would actually use.** A control must distinguish the
competing explanations it claims to separate — genuine independence from a change
made where the consumer never looked — and a deliberately dependent mutant must
fail the same control. Routing the same production rule through two callers
establishes routing consistency, not the correctness of that rule; independently
justified expectations remain separate machinery, and reference independence is
never repaired by having the reference call the production authority.

These obligations derive the next carrier, checker or control from a concrete
consumer question. They also say when none is justified: do not grow the
representation to repair a distinction that was already present and then
discarded.

## Cost to the existing architecture

Named up front so they are non-claims from the start and not discoveries later.

- **A runtime type boundary that does not exist today.** Component contracts describe static artifacts; nothing validates incoming data against a contract. Analytical contracts carry a relation *type*; the rows arrive at runtime and must conform. "Does this realization honour its contract" is only checkable if the runtime carries a witness. This is a new seam in every target family, and it is the one place where a target might legitimately need something the IR cannot pre-compute. The *distinction* between schema-decidable and instance-decidable judgments is a stage-1 obligation (invariant 16); only the transport of the witness across targets is deferred (D4).
- **Determinism changes shape.** Every other target is a pure function of contract and emitter. Analytical pixels are not: domains, ticks, label collision, and bins depend on values. Invariant 9 scopes the rail's claim accordingly.
- **Substrate divergence is worse than for components.** SVG, Canvas, RN/Skia, SwiftUI `Path`, Compose `Canvas`, Figma vectors share no layout model, no flexbox, and differ in path and text-measurement semantics. DOM affordances carry almost nothing. This makes the lowering harder and the test better; per-target channel inventories in the pack are the mechanism that keeps the divergence in data rather than in emitter branches.
- **Expressiveness versus checkability.** Real analytical data has unknown grain and string units. Invariant 7 and the unproven judgment are the resolution: incompleteness is a declared state that narrows admissibility and is ledgered, not a failure that blocks authoring.
- **The closure form cannot discharge a two-member discriminated union.** A closure proves a discriminator carrier primitive by comparing it against a *same-enum control*: a sibling member pair on the same `.kind` leaf, with a compatible branch payload signature and a holding single-coordinate witness. A leaf with exactly two members has exactly one member pair — the carrier itself — so no sibling exists and obligation 7 is unsatisfiable **by construction** rather than false. Measured on `assertion.kind`, whose two members make `assertion.kind:aggregate~ratio-comparison` its only pair: obligations 1–6 hold, including obligation 3's *identical outside the assertion* (the carrier plus the aggregate branch's `op` normalization collides the stimuli), obligation 7 is indeterminate for want of a control, and obligation 8 fails because all seven footprint coordinates are primitive — so constructor and payload are composite under this encoding and composite-constructor versus derived-discriminator must be re-decided. The residue is real and stays held open in `codomain-adjudications.json`; what is missing is a proof form for a binary discriminator. Adding a third member to supply the control would be manufacturing the evidence the form exists to require.
- **The erasure instrument cannot witness a coordinate whose ABSENCE is itself diagnosed.** A witness needs an erasure that leaves the surrounding representation well-formed: two stimuli must be distinguishable before it and identical after, with the erased side still a legal declaration. Where the engine diagnoses the *absence* of a coordinate, that condition cannot be met — the erasure is the violation, so the erased side is not a stimulus but the defect. Measured on `relation.derivedBy.bin.closure`: the field is optional in the schema, so `delete-slot` is the correct erasure and the erased declaration is schema-valid, yet deleting it introduces `REL_BIN_CLOSURE_UNDECLARED` — the diagnostic of `CASE_WHICH_BIN_GETS_TEN`, whose `asserted` is literally *bin with no declared closure* and whose terms carry `invariant:declared-closure`. The operation is not what decides this: `assertion.aggregate.nulls:exclude~<absent>` uses the same `spell-member-as-absent`, and IS witnessable, because an absent null policy is a legal default the engine does not diagnose. Such a coordinate is neither an artifact nor derived vocabulary, and its necessity is stated by the diagnostic that names its absence rather than by a discriminating pair. **The clause, not the vocabulary, was what needed correcting.** The instrument already exempted a semantic finding that the erasure produced, so that "a pair which changes only the tag is not refused for the finding the change is about" — but it *stated* that rule for one class, a member pair on a discriminator, while *measuring* something else: whether the erasure reached beyond the coordinate's own slot. The exemption is now stated for what it measures. Erasing a declaration is confined to the declaration's slot, so the `REL_BIN_CLOSURE_UNDECLARED` it produces is the corpus's own rule about the missing declaration — the distinction under test — and both `bin.closure` coordinates now carry holding witnesses and are adjudicated `witnessed`. The well-formedness line does not move: `REL_DERIVATION_INPUT_MISSING`, `REL_DERIVATION_RESULT_NOT_DERIVABLE` and `REL_DERIVATION_CYCLIC` are the boundary's own refusals, carry no corpus case, stay collateral for every class, and a slot-local erasure that produces one is still refused. So no fifth disposition is needed: a *declared* necessity is an ordinary necessity whose pair happens to be one fixture minus the declaration, and `witnessed` was always the right verdict — the instrument was refusing the evidence, not the vocabulary declining to name it. By contrast `evidence.rows.*#present` has no such pair at all: 164 of 213 specimens carry no `evidence.rows`, so presence is varied widely, but no fixture IS another fixture plus rows, which is what collision requires once the erasure leaves a row-less fixture untouched.
- **A bound reference's incidence has a quotient now: the erasure REBINDS to the operand's own declared names.** The census carries an `#incidence` coordinate on every name reference, and its erasure used to rewrite the slot's names to reserved tokens — a legal quotient image but not a legal DECLARATION wherever the derivation boundary must resolve the reference, so eighteen `reference-topology` coordinates had no verdict this instrument could produce. The relation model now declares each derivation branch's operand namespaces (`x-fsds-operands`, the same doctrine as `x-fsds-sequence`: the declaration carries the fact and the walk refuses to guess — though the two keys differ deliberately, because a name list with no `x-fsds-sequence` is a defect while a reference with no namespace is simply UNBOUND, which assertion references legally are), the census carries the namespace on the locator, and the erasure rebinds a bound slot to the operand's own declared names in declaration order — read off the fixture, not reconstructed from the path. Declared names resolve, arity and distinctness survive, and every pair of stimuli differing only in WHICH declared things the slot binds is identified. Measured over the 34 live `reference-topology` coordinates: the never-discharged count falls eighteen → six, and the twelve that left the list split **six discharged and six corpus-dead** — their canonical bind is the binding the corpus already writes, because the slot holds the first-declared relation — which C1e enumerates as a corpus fact rather than a walk gap, and which a fixture declaring its input relation second would make live immediately. Distinctness then took two more: the law says `join.with` differs from `from` and `graph.edgeTo` from `edgeFrom`, so `distinctFrom` rides on the operand map beside the namespace, the census carries it onto the locator, and the canonical rebind SKIPS the sibling operand's own binding — the self-join and the degenerate edge the unconstrained pick produced are gone, and both coordinates are corpus-dead for a measured reason (the sibling-skipping pick is the next declared name, exactly the binding the corpus writes; a fixture joining a third-declared relation makes the erasure move immediately). The last three (`toGrain#incidence`, `project.keep` both facets) were refused because the law writes the SAME binding a second time in the result's own declaration (`sameSet(out.grain, d.toGrain)`, `sameSet(fieldNames(out), d.keep)`), which round 30 read as the coordinate's extent being wider than its locator — a census change. The MIRROR dissolved that: the measurement showed the equation holds in EVERY corpus declaration, unlawful ones included, so taking the OTHER SIDE of the equation as the pool satisfies it by construction with a one-sided locator. The census change was never needed; the law itself was the pool. The never-discharged list is now EMPTY — the round-25 eighteen fully resolved — and the only manufactured boundary defect left anywhere is `bin.closure` on FX_H_READINGS_BINNED_DROPS_TEMP (forgetting the closure leaves the binned result underivable) — and `structure.peers[]#incidence` -- the sixth residue when the binding quotient landed -- was mended by exactly the DECLARATION that record called for: the structure now carries the same `x-fsds-operands` map the branches carry, an array's ELEMENTS inherit their annotated property's namespace, and the peer sets rebind to declared relation names. The coordinate is DISCHARGED on every fixture where it moves, and the image is lawful in BOTH binding regimes, measured rather than asserted: where the canonical bind lands on a BASE relation the divergence law is conditioned on every member being an aggregate, so the image carries no finding at all; and where the bind lands on two AGGREGATES -- one declaration order away, pinned in `necessity.test.ts` -- the law FIRES on the rebound set and the image is judged illegal `REL_PEER_GRAIN_DIVERGENCE`, which is not a boundary refusal but the semantic distinction under test, the same principle that admits a slot-local erasure producing the corpus's own rule. Neither regime depends on the corpus's declaration order, so the operand-typing question is answered by the corpus in miniature and in both directions. Reach fell 4 -> 2 because two committed peer sets already name their structure's first two relations and the rebind is the identity on them; no verdict moved, and no witness names the coordinate. **The round-25 stimulus is now admitted**: on `FX_N_NESTED_SUBTOTAL_AT_PREFIX`, rebinding the first level from `country` to `revenue` moves exactly one path, leaves both sides with a clean derivation boundary, flips the verdict admissible → `REL_GRAIN_SUBTOTAL_MISMATCH` under the already-existing cause `CASE_NESTED_SUBTOTALS_OFF_GRAIN`, and `checkWitness` accepts it for `nest.levels#incidence` — the discharge this question was opened for. **What the discharge costs is measured, not conceded**: the rebinding lands on ONE arrangement, so forgetting incidence also forgets order, and the committed `#order` witness's own pair — whose sides differ only in the arrangement — is admitted for `#incidence` too. An erasure that PRESERVED the arrangement could not identify the fixtures that differ in which declared names are bound, so this is not a defect in the choice of image; it is the isolation obligation's stated one-degree-of-freedom intent stopping at the one place enforcing it would refuse the coordinate outright. The rule that ATTRIBUTES a collision's difference to the coordinate it names now exists at ADMISSION: `DIFFERENCE_MISATTRIBUTED` refuses a witness whose stimuli differ only in the arrangement of one list, because that difference is `#order`'s degree of freedom destroyed collaterally -- the same pair stays admissible for `#order` alone and for the joint set with incidence, since the owner is then named. No committed witness is refused by the rule (the round-33 sweep measured zero genuine hazards over committed pairs; the hazard was authored-only, and authored stimuli are unbounded, which is why the rule lives at admission rather than as a pre-filed ratchet). The prototype's division — thirteen reached, eight refused — was pessimistic in one place and right elsewhere: its refusal test was coordinate-wise while evidence is refused per-stimulus, so `bin.field`, counted unreachable because the retained binned field is written a second time, is discharged wherever its rebinding lands on a declared field the boundary accepts; `toGrain`, `keep` and `edgeTo` really are refused, and their coordinate's extent being wider than its locator remains the census change a quotient for them has to make. **No verdict moved on the erasure side**: `witnesses.json` is unchanged and the supersession classes were over IMAGES, not verdicts. Filing under the new quotient then happened, and it produced the sharpest correction of the whole arc: the round-25 pair was filed for `nest.levels#incidence` and the verdict moved unresolved → witnessed — and it was WRONG to, because forgetting incidence is a canonical rebinding that lands on ONE arrangement and takes `nest.levels#order` with it while the list survives. Two definitions of primitive standing had been running side by side: `primitiveRatified` conferred it from `coordinates.length === 1`, the witness audit classified the same argument as destroying a sibling facet, `final-quotient` carried a third copy of the syntactic rule, and the subtraction gate never consulted the drift checker at all — so every consumer was internally consistent, the ledger re-recorded green, and the composition was not. There is now ONE classifier (`support.ts`), consumed by the standing function, the audit, the closure ledger and the final quotient, and the drift check is part of `analytical:subtraction:gate`. The test it applies is the CARRIER, not the leaf: collateral INSIDE what the erasure removes — a member refinement of the declared leaf, or a declaration under a holder the erasure deletes — is a sub-distinction, so subsumption stays correct and those witnesses keep primitive standing; a reference-topology facet at the SAME locator while its carrier survives is an independent degree of freedom destroyed in place, and does not ratify. The filed witness still HOLDS and stays on file as evidence — `DIFFERENCE_MISATTRIBUTED` does not fire on an occupant difference — but the verdict returned to `unresolved`, because `witnessed` in this vocabulary means primitive ratification and the collateral is a sibling facet. The check is now inadmissible at the gate rather than visible only in a test: `subtraction --gate` reports the drift by name. One published verdict moved with it — `assertion.aggregate.along#present` was already `witnessed` under the syntactic rule, and its own adjudication prose had always said the witness "does NOT by itself establish the coordinate as a primitive analytical axis"; under the carrier test its collateral is conditional (the erasure deletes the list), so it keeps primitive standing and the published ledger is consistent rather than retroactively demoted. **And the classifier TRIAGES the candidates before anything is filed.** Run over the live basis candidates as single-coordinate witnesses, it partitions them 74 atomic / 8 own-refinements / 2 sibling-facet / 1 outside: 61 of the 64 unresolved candidates could in principle be ratified, and exactly three can never be ratified by a primitive claim — `nest.levels#incidence` and `toGrain#incidence`, each taking its own `#order` with it, and `structure.peers[]#present`, whose erasure reaches outside the holder it names. Those three are owned by the interaction family rather than by a primitive claim, and filing proceeds against this measured partition instead of discovering the standing question afterwards — which is the round-38 mistake, now unrepresentable here because the pin is two-directional: a later erasure change that widens or narrows the unwitnessable set fails it.  **And the first witness under the repaired standing is FILED.** `evidence.grainWitness#incidence` moves unresolved -> witnessed on an AUTHORED stimulus whose judgment follows from an already-existing cause: the declared witness column becomes one that repeats across rows, and the corpus's fan-out cause (`REL_GRAIN_FANOUT`, INSTANCE evidence) turns an admissible judgment illegal. The classifier classes it ATOMIC, so the witness ratifies primitive standing rather than a coarser claim -- 59 of 60 holding single-coordinate witnesses now ratify -- and the drift check that would have caught the round-38 overclaim is green on all three bases. It is the first verdict movement filed against the triage rather than discovered to be one. **And a SECOND witness is filed under the same standing.** `relation.derivedBy.aggregate-to-grain.from#incidence` moves unresolved -> witnessed on an authored pair over the committed `FX_NESTED_SUBTOTAL_OFF_HIERARCHY`: the a-side is illegal under the already-existing cause `CASE_NESTED_SUBTOTALS_OFF_GRAIN` (`REL_GRAIN_SUBTOTAL_MISMATCH`, a subtotal at a grain the nest does not declare) because the committed declaration aggregates the `hierarchy` relation, and moving `structure.relations.subtotals.derivedBy.from` to `sales` makes the same declaration admissible while nothing else about the fixture differs. The classifier classes it ATOMIC, so it ratifies primitive standing -- 60 of 60 holding single-coordinate witnesses now ratify -- and the drift check is green on all three bases. It is a coordinate the closure gate was waiting on nowhere: filing it moves the unresolved count 67 -> 66 and no carrier's diagnosis, which is what the targeted triage predicts for a candidate that blocks nothing. **And a THIRD witness is filed, this one on a MEMBER PAIR.** `field.additivity.kind:non-additive~ratio-measure` moves unresolved -> witnessed on an authored pair over the committed `FX_GDP_PER_CAPITA_ROLLUP_MEAN`: its `gdp_per_capita` field is a ratio measure averaged to a region grain, so the committed side is illegal `REL_RATIO_MEASURE_AVERAGED`, and declaring the same field non-additive makes the judgment admissible while nothing else about the fixture differs. The classifier classes it ATOMIC, so it ratifies primitive standing -- 61 of the 61 holding single-coordinate witnesses now ratify -- and the drift check is green on all three bases. Filing it moves the unresolved count 66 -> 65, the freeze split to 19 witnessed / 71 unresolved, and the ratifiable set to 62. The population lesson repeats with a twist worth keeping: the patched side's `_PATCHED` id ALREADY exists, minted by the additive-against-ratio-measure witness over the same base, so this filing swaps one synthesized specimen without adding a distinct id -- 26 ids repeat rather than 27, and 165 specimens carry an id-resolving outcome rather than 166. That the same base fixture now carries two filed member-pair witnesses, differing only in which additivity kind the patched side declares, is the member-pair distinction being earned twice over rather than once. **And a FIFTH witness is filed, on a derivation's FIELD binding.** `relation.derivedBy.normalize.field#incidence` moves unresolved -> witnessed on an authored pair over the committed `FX_SHARE_OF_AVERAGE_SCORE`: the committed declaration normalizes the non-additive `avg_score`, illegal `REL_ADDITIVITY_NORMALIZE_NONADDITIVE` under `CASE_NORMALIZED_AVERAGES`, and binding the relation's key field `region` instead is admissible -- so which field a normalize reads is the degree of freedom that decides whether the additivity law fires. It classes ATOMIC and ratifies (63 of the 63 holding single-coordinate witnesses), taking the subtraction to 63 unresolved of 118, the freeze split to 21 witnessed / 69 unresolved and the ratifiable set to 60. It is the FIRST filing that reaches a closure CARRIER: the two `normalize~X` closures now carry obligation 8's composite diagnosis, where the previous four filings left the closure diagnosis untouched because they blocked nothing. Its `_PATCHED` id is new rather than shared, so the specimen population gains a distinct id for the first time in three filings. **And a FOURTH witness is filed, on the null enum's second member pair.** `observation.null:censored~suppressed` moves unresolved -> witnessed on an authored pair over the committed `FX_SURVIVAL_MEAN_WITH_CENSORED_ROWS`: the corpus reads a censored bound as an observed value, which is illegal `REL_NULL_CENSORED_AS_OBSERVED`, and writing the `suppressed` member at that same slot leaves `null:missing-mechanism` outstanding rather than a finding, so the two members are separated by which obligation they attract and not by a difference in encoding. The classifier classes it ATOMIC, so it ratifies primitive standing -- 62 of the 62 holding single-coordinate witnesses now ratify -- and the drift check is green on all three bases. Filing it moves the unresolved count 65 -> 64, the freeze split to 20 witnessed / 70 unresolved, and the ratifiable set to 61. Two structural notes. First, a three-member enum now has TWO of its three member pairs witnessed -- `absent~censored` and `censored~suppressed`, which between them fix the censored member against both of its neighbours -- and the third, `suppressed~<absent>`, is of the same authorable shape. Second, the `_PATCHED` id is minted per BASE fixture rather than per witness, so a base carrying two filed witnesses contributes two fixtures under one id: this filing moves neither the distinct-id count (111) nor the repeated-id count (26), and only the oracle-bound figure (165 -> 164), because an id the oracle does not know cannot be resolved to an outcome. **And the terminal class for the three is NOT retention.** `required-derived-vocabulary` has two clauses and the one-clause policy text conflated them: CANDIDACY is the erasure test the policy is phrased in (an independently grounded cause requires a distinction that becomes unexpressible when exactly that coordinate is erased), and ADMISSION is what `final-quotient` enforces (the verdict must name a LIVE RETAINED coordinate the content is derivable from — invariant 17's factoring, which is why `derivedBy.kind` is retained and not witnessed). `nest.levels#incidence` satisfies candidacy and fails admission — nothing the kernel retains carries its content — so retention was refused by the close condition by name and the coordinate stays `unresolved`. That is a structural blocker rather than a bookkeeping gap: `witnessed` is measured impossible for it, `representation-artifact` is false (the distinction is real and oracle-separated), and `not-yet-admitted` requires removing it from the kernel and losing the distinction. Obligation 8 admits only non-primitive, non-interaction, adjudicated dependencies, so the three structurally-unwitnessable coordinates (`nest.levels#incidence`, `toGrain#incidence`, `peers[]#present`) have no terminal class this vocabulary can name without one of those three moves — a decision about the vocabulary, recorded rather than worked around.**And non-identity is not evidence.** 47 of the 61 ratifiable candidates change a fixture, but a witness needs two stimuli the oracle SEPARATES that the erasure identifies, and the constructibility sweep measures that against committed fixture pairs and against the synthesized specimen shapes: exactly ONE candidate is separable by a committed pair (`evidence.rows.*#present`, and the pair is about the rows' CONTENT — both sides carry rows, so it has never been filable as a presence witness), 17 have such a shape among the specimens (raw material for authoring, not citable stimuli, since a specimen repeats ids), and the remaining 44 have no separating shape at all. The bottleneck is therefore EVIDENCE rather than the instrument: every candidate can now be imaged and every class is known, and what is missing for the 44 is a discriminating case the corpus does not carry, and for the 21 an authored stimulus whose judgment follows from an already-existing cause. `C1f` pins the refusal causes — six at the landing, five since the peers declaration — the admitted authored pair, and the refused arrangement-only recast; `C1h` keeps the prototype that predicted the division and pins that the landed executor agrees with it on every coordinate both express, so the prediction cannot drift into a second definition of the erasure.
- **The ORDER facet is emitted only where the declaration says the sequence is read, and a JSON array cannot say that by itself.** `addReference` used to emit `arity`, `order` and `incidence` for every name list, with `list` read from the emitted schema — and that schema carried no set-versus-sequence fact, because the five plain name-list declarations were identical but for `minItems` while the authority lived in the laws (`project.keep` is compared with `sameSet(fieldNames(out), d.keep)`; `nest.levels` is compared positionally by `isDeclaredNestGrain`, and `toGrain` against it). Permuting each list at its own slot measured the difference: `project.keep` and `structure.peers[]` never move a judgment over the instances each has that are long enough to permute, so their `#order` measured the encoding; `nest.levels` moves it; and `along`, `nonAdditiveAlong` and `grainWitness` had no committed instance long enough to permute at all. **The fact now lives on the declaration.** Every array-of-Name in `relation-model.ts` carries `x-fsds-sequence`, `listFacets` THROWS on a list that carries neither value — so a new name list arrives failing rather than silently gaining a facet nothing can adjudicate — and the five set-valued facets left the kernel with `representation-artifact` verdicts, which `final-quotient` recognizes as a third factorization form (`declared-set-order`) rather than as a reason string. What the corpus could not decide is stated rather than glossed: the untested class is not the inert class, which is why `toGrain#order` — no committed instance long enough to permute — is settled by an authored stimulus instead. A further asymmetry runs the same way and is still open: `relation.grain` is a name list declared as a union, so the walk emits the leaf and none of the three facets at all, and its order is inert over the 32 multi-element instances the corpus carries. The same facet's ARITY is a separate question and does not have one answer: `nonAdditiveAlong#arity`, `grainWitness#arity` and `peers[]#arity` each carry an authored pair whose sides differ at exactly that coordinate, while `toGrain#arity` is **not independently erasable** — the law requires the declared result grain to equal the target grain as a set, so truncating the target alone leaves the image unable to type its own result — and `nest.levels#arity` is evidence-blocked, because a three-level nest is admissible exactly as a two-level one is. A shape gap is therefore not one thing, and the class it was filed under said nothing about which.
- **Endpoint bindings affect the conservation judgment independently.** In the [flow case](../../scripts/analytical-inventory/endpoint-incidence/expected.json), changing either reference can split a leaking interior node into terminals. Another interior node remains balanced. Reversing every edge exchanges incoming and outgoing amounts and preserves the leak. The [replay](../../scripts/analytical-inventory/endpoint-incidence/replay.mjs) checks the amounts, locations and both reference erasures under every input-field order. Each erasure must leave its surviving sibling distinct. When the two listings for a joint claim disagree, that claim is inadmissible. The single witnesses establish neither joint confluence nor an isolated discriminator. The closure census in `closure.test.ts` checks which normalizations consume a primitive.
- **Binning can invalidate the declared grain.** The position of a reading is a quantitative key. Replacing the value by its interval leaves positions distinct. Replacing the position by its interval can merge positions within that interval. Separated positions can still remain distinct, so the declaration alone owes `grain:declared`. The [independent predictions](../../scripts/analytical-inventory/bin-incidence/expected.json) and [replay](../../scripts/analytical-inventory/bin-incidence/replay.mjs) check this distinction against the filed `relation.derivedBy.bin.field#incidence` witness, including a wrong obligation and a wrong erasure. The arithmetic is an external example of possible key loss. The engine judges the declarations. Under closure obligation 8, forgetting the selected field during normalization consumes an independently necessary distinction and cannot establish the discriminator alone.
- **A witness side's required outcome must be a judgment the corpus supplies.** The pool is the corpus's own causes and obligations plus the ABSENCE of a finding on a near-neighbour; the boundary's well-formedness refusals are deliberately not in it, because the doctrine's own line says they carry no corpus case. Measured on the six join-cardinality member pairs, which had stood as one undifferentiated block. One carries a holding witness — `one-to-many~many-to-many`, whose sides are both corpus-licensed, the second reaching the corpus's `grain:declared` obligation because a join multiplying on both sides determines no result grain. Five do not, for two different reasons. `one-to-one~many-to-one` is refused because the authority determines the same result grain for both members, so no cause separates them; the other four are refused because the only distinguishing outcome on one side is `REL_DERIVATION_RESULT_NOT_DERIVABLE`, and a pair whose distinction IS a well-formedness refusal is not evidence about the coordinate -- it is evidence that one of the two declarations does not type. **Whether such a pair should nonetheless count is open**, and it is the first refusal here that turns on the KIND of required outcome rather than on the erasure or the corpus. The family is recorded rather than left as a backlog: a coordinate the authority cannot distinguish stays unresolved with that reason, which is a result and not a pending question. **And the pool is now a CLAUSE rather than a stated intention.** Nothing enforced it while a hand adjudication's cause was free text, so an authored pair could present a well-formedness refusal as if a cause explained it. `checkWitness` now reads the pool off the SAME oracle the sides resolve against and refuses an authored outcome that names no diagnostic, names a `REL_DERIVATION_*` code, or cites a code or term the corpus does not carry (`OUTCOME_NOT_CORPUS_SUPPLIED`). Measured before landing: all thirty-seven hand-adjudicated sides already on file cite the corpus, so the clause refuses no existing witness, and it is pinned two-directionally — the clause refusing a filed witness fails, and the clause admitting an authored refusal fails. **And WHICH side carries the refusal is the whole question, which the specimen population cannot answer.** `separatingPairs` clones a base fixture and keeps its id, so a specimen pair can show a judgment that names nothing on either side while the COMMITTED fixture at that id carries an ordinary corpus cause. Re-measured over the three remaining single-path candidates, as each would actually be filed: `relation.derivedBy.graph.value#incidence` and `relation.derivedBy.normalize.field#incidence` author cleanly — their committed sides are illegal under `REL_FLOW_NOT_CONSERVED` and `REL_ADDITIVITY_NORMALIZE_NONADDITIVE` respectively — while `relation.derivedBy.project.from#incidence` does not, because the side that fails to type is the AUTHORED one.  **And the pool clause checks VOCABULARY where a second clause checks APPLICABILITY.** A hand adjudication states what the engine will say about a stimulus the oracle does not carry; `OUTCOME_NOT_CORPUS_SUPPLIED` verified that the cited cause exists in the corpus, which is a fact about the vocabulary and not about this stimulus, and nothing compared the declaration against the engine. `OUTCOME_NOT_OBSERVED` now re-judges the authored side and refuses a declaration the engine does not produce. The clause has a filed casualty, and it is the right one: `evidence.grainWitness#incidence` declared `REL_GRAIN_FANOUT` for a witness column named `orders` — the RELATION, not a declared column — and the finding came from `row[f]?.value ?? "null:" + absent` repeating the same sentinel in every row, so a missing-field lookup was read as observed repetition. A witness is read only from rows that carry a value for every named column: an unresolved column leaves a SCHEMA-class `grain:declared` obligation, a declared column with no observations leaves an INSTANCE-class one, and a duplicated readable value still produces the instance finding. A unique readable value is admissible only when every SUPPLIED row was readable, because the two directions range over different populations: a repeat among the readable rows refutes uniqueness over the supplied population, which contains them, while the absence of a repeat over a proper subset establishes nothing about the rows that were discarded — each may carry a key that repeats one already read. A partially readable witness therefore leaves the same INSTANCE-class obligation standing. The fabricated entry is removed, the verdict is `unresolved` with that reason, and the replacement pair needs rows that do not yet exist — one declared column unique, another repeating — which is corpus work for the next slice. NON-CLAIM: the two unreadable states are distinguished by EVIDENCE CLASS and detail rather than by two catalogued codes; giving the declaration-level defect its own diagnostic means a catalogue entry plus a corpus case and its near-neighbour, and that is not done here. So of the seventeen specimen-shape candidates exactly ONE is closed by the pool clause and sixteen remain authorable, which is a narrower and more useful statement than "seventeen are backlog".
- **Where it lives** (decision D1, recommended, not decided): relation contracts at `packages/ds-contracts/relations/<Name>/<Name>.relation.json` against `relation.contract.schema.json` (exists; today only fixtures instantiate it, inline under `analytical-fixtures/`); pack authoring source at `packages/ds-contracts/analytical-pack/` (exists); engine at `packages/ds-codegen/src/analytical/` (exists: the corpus-integrity checker and the stage-1 engine) with its own `RelationIR` / `ProjectionIR` module rather than growing `ir.ts`. Emitters extend the existing target packs so tokens, styles, admission, and the CI generated-tree diff apply unchanged.
- **The tabular oracle and `Table`** (decision D2, a probe, not a commitment): the existing `Table` component (`CODEGEN-TABLE-COMPOUND-PARTS-REALIZATION-01`) is the *candidate* realization of the tabular projection. The probe is whether it can carry a genuinely lossless peer projection of every stage-3 structure — multi-relation graphs, distribution-shaped cells, uncertainty, null kinds, units, derivation lineage. If it cannot, that does not falsify the normal form; it falsifies the assumption that one table component is the canonical human-readable oracle, and the oracle is then the typed relational serialization, rendered as several coordinated tables.

## Order of construction and what each stage falsifies

The order is forced by dependencies, which is why it is doctrine rather than schedule: the oracle must exist before the thing it checks; the type must be able to reject before it is asked to accept. A stage-N engine is judged only on corpus cases whose `stage` is at most N; later cases are not-yet-adjudicable, neither pass nor fail.

| Stage | Builds | Falsifier | Stop condition |
|---|---|---|---|
| 0 | This doctrine and the corpus (`corpus.jsonl`), each case with its expected judgment. No engine. | Can every case be described in the vocabulary appendix without a form name? | A case that can only be described as "a bad *X*-chart" means the vocabulary is incomplete; fix the vocabulary, not the case. |
| 0.5 | The corpus contract repaired so it cannot bias the engine: case identity split from diagnostic identity, per-case stage and evidence class, the `unproven` verdict with an obligation, vocabulary pinned to this document both ways. | Cases outnumber diagnostics; stage-1 cases are a non-empty selectable subset; the vocabulary and this document cannot drift apart silently. | A corpus in which every diagnostic has exactly one case. |
| 1 | L0–L2 as executable types over a **relational structure** (`relation.contract.schema.json`, recursively closed); the checkability engines as pure, order-independent, **answer-blind** rules (`engines.ts` imports nothing from the corpus and names no case); the **three-valued**, occurrence-bearing judgment with evidence classes; answer-free fixtures under a binding ledger (`analytical-fixtures/`, the only place a case meets a fixture); necessity witnesses are stage 1.5: a heterogeneous fixture (per-observation null kind beside observed values), a legal near-neighbour per diagnostic, a discharge triad per obligation, a holdout authored against a recorded rule digest, and the five probes (a categorical-vs-ratio relation, a binned ratio field, an OHLC-over-interval relation, a nested hierarchy, a graph with an isolated node) expressed without a form-specific field. | Every **stage-1** corpus case returns exactly its expected judgment (one occurrence, in the case's evidence class); the cases partition as the corpus partitions them; the engine's distinct diagnostics over stage-1 cases equal the catalogue's stage-1 diagnostics; every near-neighbour is admissible; the holdout matches; alpha-renaming every identifier changes nothing but subjects. | Undercount (two catalogue causes collapse into one emitted diagnostic) or overcount (a diagnostic per case: overfitting); a probe expressible only with a form-specific field; the column-level qualifier design surviving the heterogeneous fixture; a judgment that changes under declaration or rule order. |
| 1.5 | The **necessity census** (`census-stage1.json`, `witnesses.json`, `removals.json`, `necessity.test.ts`): every independently variable coordinate of the stage-1 kernel — schema leaves, assertion-grammar leaves and enum-member distinctions, derived from the emitted fixture schema — dispositioned as **ratified** (a pair of oracle- or hand-adjudicated stimuli whose required outcomes differ and which collide once the coordinate is erased; separating sets of at most 2, the bound fixed before any ablation ran) or **not-yet-admitted** (removed from the kernel with the stage that may re-earn it). Result: of 46 leaves, 212 distinctions and 10 name references, 81 ratified and 177 not-yet-admitted (128 re-earnable at stage 2, 49 at stage 3); the kernel is 26 leaves and 21 distinctions, every one witnessed, four of them only jointly in a minimal 2-set; the scale labels are derived aliases over four capability coordinates (`transformation` × `cyclic` × `proportion` × `index`; `count` ≡ `ratio`, discreteness unwitnessed); `rollup` is an aggregate (target grain and rate re-derivation carry no stage-1 witness); the stage-1 judgment ledger is conserved byte-for-byte modulo the occurrence-key rewrites those removals imply. | Each retained coordinate has a discriminating pair — two structures that differ only in that coordinate and differ in required outcome — and no coordinate survives without one; the harness rejects a non-collision, a non-minimal 2-set and an invalidity-only erasure. | A coordinate with no discriminating pair; a bound loosened after the ablations to keep a coordinate; a dependency needing three or more coordinates (the factoring falsified). |
| 2 | L3 view algebra with typing rules and the five-kind classification, closed over relational structures. | Every stage ≤ 2 case returns its expected judgment; `bin` on ratio yields interval shape + count; unequal widths force density; `aggregate-to-grain` refuses non-additive rollups and returns unproven on unknown grain; `graph` conservation is unproven without rows and illegal with violating rows. | A derivation whose output type cannot be stated without reference to how it will be drawn. |
| 3 | L3.5 task table with the encoding-induced-claims rule, L4 projection space and **combinators** (`layer`, `facet`, `embed`), the **enumerator**, and the alias catalogue *generated* from it. | Every stage ≤ 3 case returns its expected judgment; for each probe the enumeration contains the expected forms and excludes the corpus's illegal ones; a graph is enumerable only with non-metric position; a layered OHLC and an embedded trend-in-table type-check from their parts; declaring a lookup task over a truncated length encoding is still illegal. | An expected form reachable only by adding a form-specific field below L4, or a composite that needs its own rule, or a task declaration that erases an encoding-induced claim, or a **peer-projection conservation** case (the seven at stage 3) expressible only by naming an accessibility technology in the projection space — those obligations were authored before the projection space existed and are licensed externally, so failing to express them falsifies the projection model rather than the corpus. |
| 4 | The **tabular** realization first (D2 probe against `Table`), then one visual realization (SVG in the DOM, one web family); the runtime conformance witness against real rows. | The lore oracle: every visual assertion is derivable from the table. Then the four probes plus a force layout lowered through the same IR. | A visual assertion with no tabular derivation that is *not* classified perceptual-only; a stage-3 structure `Table` cannot carry losslessly (which redirects the oracle, not the doctrine). |
| 5 | Navigational and textual a11y projections; WCAG gates derived from channel capacity; the residue enumeration per family. | Traversal order equals declared order under a by-measure sort; non-colour-only forced by hue capacity; each family's residue listed and non-empty; the interaction-conservation cases return their expected judgment. | Empty residue for any family. |
| 6 | Cross-substrate: the remaining web families, React Native, then a native target and Figma, each via its pack channel inventory. | Same IR, no per-target semantic interpretation (normal-form condition 3 under direct test). | A target that needs a relation field the IR did not pre-derive — this is the informative outcome, to be recorded as IR growth, not patched in the emitter. |

Two adversaries are deliberately early. The OHLC relation *looks* like a chart type and is actually a constrained relation; if the substrate expresses it with no `candlestick` concept below L4, that is strong evidence. The graph relation is the opposite case — position is not data, and an isolated node is not an edge — and forces both the relational-structure position and the projection layer's ability to decline a claim.

### Stage-3 precommit (recorded before stage 3 runs)

Stage 3 is the only stage that can answer the thesis, so its success condition is fixed in advance rather than read off whatever the enumerator produces:

> Given one analytical authority, the system independently enumerates at least two structurally different, semantically lawful projections whose shared claims can be mechanically identified, whose losses are explicit, and whose target-specific residue is non-empty — with no form name participating in the derivation.

The experiment is not "projection-space implementation." The enumerator, the task table, channel capacities, the combinators and the generated alias catalogue are mechanisms; the claim is **can analytical realization be derived rather than selected?** Four closures are fixed before stage 3 produces output. The first three close ways that sentence is gameable; the fourth is the control without which a hash-to-template implementation passes the other three.

**1. Distinctness is downstream of a frozen authority.** Different derivation chains do not count: `relation → aggregate → A` against `relation → bin → B` shows that different analyses yield different realizations, which is not the claim. The claim is that *one admitted analytical object inhabits multiple lawful projections*, so the core witness freezes relation, derivation and task and requires distinctness after that.

> Two projections are structurally distinct iff, from the same relation, derivation and task, they differ in projection topology: coordinate-space family, semantic channel assignment for at least one task-bearing variable, or projection family (visual / tabular / textual / navigational). Mere parameter variation within the same assignment does not count.

A cartesian position/length realization and a tabular key/value realization are genuinely distinct; two cartesian variants differing in orientation are one proof, not two.

**2. Residue is bounded by analytical standing, not by meaninglessness.** "Non-claim-bearing" is directionally right and too strong: residue carries real realization semantics — focus affordances, label-placement policy, text wrapping, simulation parameters, collision handling, animation, native interaction mechanics. The boundary is standing:

> The shared substrate owns analytical claims. Projection and realization residue may affect perception, interaction, layout and substrate mechanics, but may neither introduce nor negate analytical standing.

This is what makes the force-layout adversary coherent: its coordinates matter perceptually while remaining analytically non-authoritative, which is a different statement from "they mean nothing."

**3. The anti-lookup falsifier precommits set deltas, not directions.** "Changes in a predicted direction" is satisfiable loosely, so the predictions are recorded as required membership changes before the run:

```text
ratio -> ordinal
  MUST remove every projection whose task-bearing assignment requires ratio capacity
  MUST preserve nominal/ordinal-compatible alternatives

grain declared -> unknown
  MUST remove every projection whose legality depends on grain
  MUST preserve projections whose admissibility does not inspect grain
  MUST carry the grain obligation

non-cyclic -> cyclic
  MUST add at least one cyclic-capable assignment if target capabilities provide one
  MUST NOT remove unrelated cartesian/tabular lawful assignments merely because
      cyclicity became available
```

**4. Irrelevant-perturbation invariance (the control).** Change a semantic fact no candidate projection and no declared task depends on; the admissible set is byte-identical after normalization. Without this, an implementation that hashes its input into a different template set passes every "relevant perturbation changes something" test.

Together these are a four-part metamorphic test: narrowing semantic standing removes predicted projections; supplying standing adds predicted projections; creating an obligation narrows without fabricating illegality; irrelevant semantic change leaves the enumeration unchanged. The review posture after stage 2 closes is therefore hostile and constructive rather than ontological — **show me this is discovering projections rather than recognizing forms we taught it** — and reviewing stage 3 primarily for ontology quality wastes the only stage that can answer the thesis.

### Sequencing decision, recorded at entry

Stage 2 is **not ratified** when the bounded experiment runs, and the experiment does not ratify it. What the decision permits is a bounded experiment **against the current analytical basis** — recorded here as an explicit sequencing choice rather than smuggled in as a satisfied acceptance bar. `REL-VIEW-ALGEBRA-01` stops below L4 and excludes the projection space, so nothing in the experiment discharges that spec or adjudicates any of its unresolved census coordinates.

The basis is named with its **actual admission evidence**, not its provisional status: fixture `FX_N_STOCK_SUM_ALONG_PRODUCT` — relation `stock`, grain `[product, date]` declared, `product` nominal, `date` interval and instant, `on_hand` ratio and semi-additive with `nonAdditiveAlong: [date]` — whose canonical judgment is `admissible` with no diagnostics and no obligations. The facts the projection rules consume are the two fields' transformations, the measure's additivity and its non-additive dimension, and the declared grain.

A premise whose truth matters to a candidate is **established, carried as an obligation, or shown irrelevant to that candidate**. Provisional status is never a substitute for one of those three: the permission to experiment is not a licence to admit an unsupported semantic claim, and a premise that cannot be discharged narrows the candidate set rather than being waved through by a note.

Results are **conditional on that basis**. A successful projection result is not retrospective proof that any coordinate in the representation is necessary; the necessity question stays exactly where the census left it.

## Diagnostic catalogue

One row per **cause**. Cases — the observations that exhibit a cause, with their stage and evidence class — live in `packages/ds-contracts/analytical-pack/corpus.jsonl`; several cases may share a row here, and `corpus-integrity.ts` requires the set of diagnostics carried by illegal cases to equal this table in both directions. The cause column is written in the vocabulary appendix's terms only; the colloquial column exists to show the name is downstream of the cause. Stage is the earliest stage at which *some* case for the cause is adjudicable.

| Diagnostic | Engine | Stage | Cause | Colloquially |
|---|---|---|---|---|
| `REL_MEANINGFULNESS_ORDINAL_MEAN` | meaningfulness | 1 | the mean is not invariant under monotone transformation of an ordinal scale | average satisfaction score |
| `REL_MEANINGFULNESS_INTERVAL_RATIO` | meaningfulness | 1 | a ratio is undefined without a meaningful zero | bar of temperatures |
| `REL_MEANINGFULNESS_INTERVAL_SUM` | meaningfulness | 1 | a sum is not invariant under the affine transformations an interval scale admits | total degrees |
| `REL_MEANINGFULNESS_NOMINAL_ORDER_STAT` | meaningfulness | 1 | an order statistic needs an order the scale does not have | the biggest region code |
| `REL_MEANINGFULNESS_CYCLIC_LINEAR_MEAN` | meaningfulness | 1 | a cyclic scale needs a circular mean; the linear mean depends on where the period is cut | mean of 23:00 and 01:00 is noon |
| `REL_IDENTITY_AGGREGATED` | meaningfulness | 1 | a key is not a quantity; no aggregate over it is meaningful | total of the user ids |
| `REL_TEMPORAL_INSTANT_SUM` | meaningfulness | 1 | instants are interval-scaled in time; only their differences, which are durations, are meaningful | adding two dates |
| `REL_ADDITIVITY_SUM_SEMIADDITIVE` | additivity | 1 | the measure is declared non-additive along that dimension, whether the sum is an aggregate or a stack | total inventory for the year; stacked inventory over time |
| `REL_ADDITIVITY_NORMALIZE_NONADDITIVE` | additivity | 2 | normalization presumes the parts sum to the whole | 100% stacked averages |
| `REL_RATIO_MEASURE_AVERAGED` | additivity | 1 | a rate must re-derive from its numerator and denominator at the new grain | average of per-capita rates |
| `REL_GRAIN_FANOUT` | additivity | 2 | rows duplicated by a one-to-many join inflate sums and counts | double-counted revenue |
| `REL_GRAIN_SUBTOTAL_MISMATCH` | additivity | 2 | the subtotal derivation is undefined off the declared grain | nested table with wrong totals |
| `REL_PROPORTION_SUM_ACROSS_WHOLES` | additivity | 1 | proportions of different wholes are not additive | shares of two markets added |
| `REL_UNIT_INCOMMENSURABLE_SHARED_SCALE` | dimensional | 3 | dimensional analysis fails across a shared scale | dual-axis line; target line in the wrong unit |
| `REL_UNIT_SUM_INCOMMENSURABLE` | dimensional | 1 | values in different units are not summable | total revenue across currencies |
| `REL_PROPORTION_WHOLE_UNDECLARED` | declaration-missing | 1 | the normalization base is absent | percent of what? |
| `REL_INDEX_BASE_MISSING` | declaration-missing | 1 | a rebased value has no referent | index = 100 with no anchor |
| `REL_BIN_CLOSURE_UNDECLARED` | declaration-missing | 2 | boundary membership is ambiguous | which bin gets 10.0? |
| `REL_NULL_INTERPOLATE_UNDECLARED` | declaration-missing | 3 | interpolation asserts a value that is not there | line through a gap |
| `REL_DIVERGING_MIDPOINT_UNDECLARED` | declaration-missing | 3 | the midpoint is a claim | diverging ramp with an arbitrary centre |
| `REL_SORT_AS_RENDER_OPTION` | declaration-missing | 3 | ordering is semantic | sort: desc in a token |
| `REL_LAYER_SCALE_UNSHARED` | declaration-missing | 3 | marks in one space imply one scale | a secret second axis |
| `REL_FACET_SCALE_POLICY_UNDECLARED` | declaration-missing | 3 | cross-facet comparability is a claim | small multiples, mixed axes |
| `REL_BIN_UNEQUAL_COUNT` | derivation-typing | 3 | the area-density invariant is violated | misleading histogram |
| `REL_TEMPORAL_INTERVAL_AS_INSTANT` | derivation-typing | 3 | the extent is lost without a declared lossy step | range bars drawn as points |
| `REL_UNCERTAINTY_DROPPED_UNDECLARED` | derivation-typing | 3 | the loss is unstated | point estimate only |
| `REL_UNCERTAINTY_UNPROPAGATED` | derivation-typing | 1 | an aggregate over uncertain values must carry the uncertainty or declare the loss | exact total of approximate readings |
| `REL_LOG_SCALE_ZERO_CLAIM` | derivation-typing | 3 | the transform is undefined at zero and destroys additivity of lengths | log axis that swallows the zeros; log-scaled stack |
| `REL_NULL_SUPPRESSED_AS_ZERO` | derivation-typing | 2 | a missing value is not a measured zero; the null kind is collapsed with no declared mechanism | privacy-suppressed cells drawn as zero |
| `REL_NULL_CENSORED_AS_OBSERVED` | derivation-typing | 1 | a censored value is a bound, not a measurement | average survival including the still-alive |
| `REL_TEMPORAL_GRAIN_MIXED` | derivation-typing | 2 | values at different grains are not co-registered | daily and monthly on one axis |
| `REL_CYCLIC_ANGLE_NONCYCLIC` | channel-capacity | 3 | angle is licensed by a cyclic scale or a composition invariant only | radial bar of regions |
| `REL_AREA_INTERVAL_SCALE` | channel-capacity | 3 | area carries ratio only | bubble of temperatures |
| `REL_HUE_CARRIES_ORDER` | channel-capacity | 3 | hue is nominal-capacity and cannot carry order | rainbow ordinal legend |
| `REL_SEQUENTIAL_ON_NOMINAL` | channel-capacity | 3 | a sequential ramp implies an order the scale lacks | regions shaded by alphabet |
| `REL_COLOR_ONLY_DISTINCTION` | channel-capacity | 3 | the distinction is not conserved under hue loss | colour-only series |
| `REL_KEY_ENCODED_TO_CHANNEL` | channel-capacity | 3 | keys are not categories | one colour per user id |
| `REL_PROVENANCE_LAYOUT_GEOMETRY_CLAIM` | provenance | 3 | layout-generated geometry carries no claim | reading distance off a force layout; reading height off a stream baseline |
| `REL_BASELINE_RATIO_CLAIM` | task-invariant | 3 | the ratio-comparability invariant is violated | truncated-axis bar |
| `REL_TASK_UNDERSTATED_ENCODING_CLAIM` | task-invariant | 3 | the encoding induces a claim the declared task cannot disavow | "it is just a lookup, ignore the heights" |
| `REL_PARTITION_NOT_EXHAUSTIVE` | task-invariant | 3 | composition requires an exhaustive partition | pie of the top five |
| `REL_PARTITION_OVERLAPPING` | task-invariant | 3 | overlapping parts double-count the whole | pie of multi-select answers |
| `REL_FLOW_NOT_CONSERVED` | task-invariant | 2 | the conservation invariant fails on the rows | leaking sankey |
| `REL_STACK_NEGATIVE_UNDECLARED` | task-invariant | 3 | stacked lengths do not sum to the total | stacked bar with negatives |
| `REL_EMBED_TASK_EXCEEDS_CHANNEL_BUDGET` | task-invariant | 3 | the task invariant is unsatisfiable within the channel budget | sparkline read as a bar |
| `REL_GEO_AREA_NON_EQUAL_AREA` | task-invariant | 3 | the map projection distorts area, so area carries no ratio | comparing countries by size on a Mercator map |
| `REL_ORDER_TRAVERSAL_MISMATCH` | task-invariant | 3 | the ordering derivation is not shared across projections | a11y reads A to Z, the visual shows rank |
| `REL_PEER_ESSENTIAL_INFORMATION_LOST` | task-invariant | 3 | a peer projection omits a claim another projection of the same relation carries | alt text that names the picture |
| `REL_PEER_CLAIM_NOT_IN_RELATION` | task-invariant | 3 | a peer projection asserts a claim the relation does not license; a projection may lose a claim, never add one | the summary says it is rising |
| `REL_ORDER_SORT_STATE_UNEXPOSED` | declaration-missing | 3 | the ordering is presentation, applied by the projection, and nothing declares it, so no peer projection can reproduce or announce it | sorted table that does not say it is sorted |
| `REL_STRUCTURE_GROUPING_LOST` | task-invariant | 3 | partition membership is carried by a channel one projection has and its peer lacks | groups you can only see |
| `REL_STRUCTURE_ASSOCIATION_LOST` | task-invariant | 3 | the association between a value and the identifiers indexing it is carried positionally by one projection and not at all by its peer | a cell with no idea what row it is in |
| `REL_STRUCTURE_POPULATION_UNDECLARED` | declaration-missing | 3 | a projection over a filtered subset without a declared population for the filter | twenty of how many |
| `REL_PEER_GRAIN_DIVERGENCE` | derivation-typing | 2 | two projections of one relation aggregate to different target grains, so they do not represent the same claim | the table totals by month, the picture by day |
| `REL_DERIVATION_DISCARDS_MEMBERSHIP` | derivation-typing | 2 | the derivation projects away the nesting membership every later projection needs to reconstruct the hierarchy | flattened so early nothing can rebuild it |
| `REL_INTERACTION_STATE_UNREACHABLE` | task-invariant | 5 | an analytical state is reachable through one channel only, so a peer projection cannot reach the same claim | you can only get there by dragging |
| `REL_INTERACTION_STATE_UNCONVEYED` | declaration-missing | 5 | a selection narrows the extent and the narrowed extent is not declared by the projection | the total changed and nothing said so |

Fifty-seven causes. The corpus carries more cases than this because several causes are observed in independent ways, and five further cases expect the `unproven` judgment with an obligation rather than a diagnostic (unknown grain under rollup; a per-row currency before rows are seen; a field that permits suppression before rows are seen; conserved flow before edge values are seen; a log transform before positivity is known).

The last eleven rows are the **peer-projection conservation** causes. They are stated over projections in general, not over accessibility technologies, and that is the point: the same cause is violated by a chart with no text alternative, by a data table that silently totals at a different grain, and by an export that drops group membership. Accessibility is where they were first written down as requirements by someone other than us, which is what makes them useful evidence — each case cites the standard that licenses it in `source` (`corpus-integrity` refuses an uncited one). `REL_ORDER_TRAVERSAL_MISMATCH` moves from stage 5 to stage 3 with the arrival of a stage-3 sibling: its stage is the earliest at which *some* case for the cause is adjudicable, and ordering conservation between a visual and a textual projection needs no interaction model.

## Vocabulary appendix

The machine-readable term list. `packages/ds-contracts/analytical-pack/vocabulary.json` must equal this table in both directions; `corpus-integrity.ts` parses it and reports any difference. Corpus cases reference these as `namespace:term`. The prose sections above describe the terms; this table pins them.

| Namespace | Terms |
|---|---|
| `engines` | meaningfulness · additivity · dimensional · channel-capacity · provenance · task-invariant · derivation-typing · declaration-missing |
| `scale` | nominal · ordinal · cyclic · interval · ratio · count · proportion · index |
| `shape` | scalar · interval · set · distribution · point |
| `unit` | dimension · rate · numerator · denominator · commensurable · incommensurable · currency · conversion-rate |
| `temporality` | instant · interval · duration · closure · grain · calendar |
| `identity` | key |
| `null` | absent · not-applicable · censored · suppressed · unknown · missing-after-join · missing-mechanism |
| `uncertainty` | none · interval · distribution · measurement-error · rounded |
| `ordering` | intrinsic · presentation · total · partial |
| `provenance` | observed · derived · imputed · layout-generated |
| `grain` | declared · unknown · fan-out · subtotal |
| `additivity` | additive · semi-additive · non-additive · ratio-measure |
| `aggregate` | sum · mean · count · min · max |
| `derivation` | filter · project · aggregate-to-grain · bin · window · rank · pivot · unpivot · join · partition · nest · graph · normalize · sort · domain |
| `derivation-kind` | truth-preserving · meaning-producing · lossy-admissible · perceptual-only · illegal |
| `task` | magnitude-comparison · composition · distribution · change-over-time · correlation · ranking · topology · flow · lookup-rollup · trend |
| `coordinate` | cartesian · polar · tabular · lane · geographic · containment · non-metric |
| `channel` | position · length · area · angle · hue · luminance · shape · texture · connection · containment · order · text |
| `capacity` | nominal-only · ordinal · ratio-only · cyclic-only · zero-baseline · sequential · diverging |
| `combinator` | layer · facet · embed |
| `projection` | peer · visual · textual · structural · navigational · interactive |
| `transform` | log · sqrt |
| `invariant` | meaningful-zero · admissible-transformation · zero-baseline · exhaustive · exclusive · declared-whole · density-under-unequal-bins · declared-closure · interpolation-policy · conservation · leakage · scale-sharing · scale-policy · channel-budget · position-non-meaningful · negative-split · extent-preserved · redundant-encoding · declared-midpoint · declared-base · shared-ordering · declared-projection · positive-domain · essential-information · representation-independence · structure-preserved · state-reachable · population-declared |

`projection` names which realization family an obligation ranges over, not a technology. A **peer** projection is the doctrine's term for a realization that carries the same claim by other means — textual, structural, navigational — and is a peer of the visual one rather than an alternative to it. The five conservation invariants are what a lawful projection must preserve across that peer set: `essential-information` (no projection may drop a claim another projection carries), `representation-independence` (nor add one, nor derive at a different grain), `structure-preserved` (partition membership and the identifiers indexing a value survive), `state-reachable` (an analytical state reachable through one channel is reachable through the peer set), `population-declared` (a projection over a subset declares the population it was drawn from).

Accessibility standards are **evidence** for these obligations, cited per case in `source`, never vocabulary. No `aria`, `role` or `html` namespace appears above, and none may be added: an obligation that cannot be stated without naming an accessibility technology is a realization detail and does not belong in the analytical relation. The corpus records each citation's status, because WCAG success criteria and ARIA attribute definitions are normative while the ARIA Authoring Practices Guide is explicitly advisory — and APG can itself recommend patterns that override otherwise-correct host semantics, so a guidance-only obligation is weaker evidence and is marked as such rather than excluded.

Terms in this table with no corpus case are the legal-side vocabulary; stage 1's legal corpus and necessity witnesses are what exercise them. A term that neither an illegal case, a legal case, nor a necessity witness ever touches has not earned its place and is removed under invariant 15.

## Falsification conditions

The doctrine is wrong, and should be narrowed or abandoned, if any of the following holds after the corresponding stage:

1. **Lore.** A realization requires a fact not present in the structure, derivation, task, or projection — and the fact is not classifiable as perceptual-only. (Stage 4.)
2. **Oracle.** A visual assertion is not derivable from the tabular projection. (Stage 4.)
3. **Rejection.** The engine cannot return the expected judgment on the corpus's stage-adjudicable cases with distinct, causal diagnostics. (Stage 1 onward, scoped by stage.)
4. **Residue.** A realization family shares everything with the substrate. (Stage 5.)
5. **Re-grain.** Rolling up a dimension of a structure breaks a projection or its navigational a11y without any change to the projection declaration — meaning the contract encoded a chart, not a relation. (Stage 3–4.)
6. **Enumeration.** A well-known legal form is reachable only by adding a form-specific field below L4. (Stage 3.)
7. **Condition 3 of the normal form.** A target requires per-target *semantic* interpretation of the relation rather than IR extension. This one is expected to be pressured hardest at stage 6, and the honest outcomes are recorded either way: IR growth refines the claim; an emitter branch on relation content falsifies it.
8. **Composite special case.** A layered, faceted, or embedded projection is admitted or rejected only by a rule written for that composite rather than derived from its parts and the combinator. (Stage 3.)
9. **Axis without necessity.** An L0–L2 axis survives into the relation schema with no discriminating pair — no two structures that differ only in that axis and differ in legality or derived meaning. (Stage 1.5.) Discharged for the kernel by `necessity.test.ts`: the live census equals the ratified set, so a coordinate can re-enter the model only by carrying a witness; the condition stays live for every later stage's additions.
10. **Task disavowal.** A declared task makes a projection admissible whose channel structure induces a claim the task does not support. (Stage 3.)

## What counts as complete

State which claim the evidence supports. The
[capability contract](analytical-capability-contract.md) defines the
observations required for each milestone.

| Bar | Requires |
|---|---|
| **Analytical normal-form candidate complete** (end of stage 3) | One authoritative relational-structure schema; L0–L3 closed under every admitted derivation; admissible, illegal, and unproven judgments with evidence classes; every retained axis has a necessity witness; corpus cases independent of diagnostic ids and several diagnostics shared; schema-level vs instance-level evidence explicit; no form name below L4; the OHLC, hierarchy, binned-distribution, and graph-with-isolated-node probes all express without escape hatches; a holdout set of cases not used to shape the rules behaves correctly. |
| **Projection system functionally complete** (end of stage 5) | Given structure + evidence + task, the legal projection set is enumerable; aliases are generated; combinators type from their parts; task understatement cannot evade channel-induced obligations; tabular and one visual target consume the same IR; a machine-comparable claim set proves the lore oracle; runtime conformance is witnessed against real rows; navigational and textual projections derive from the same source; losses and residues are explicit. |
| **FSDS substrate experiment complete** (end of stage 6) | The same analytical IR crosses at least one genuinely hostile non-DOM realization after the web proof with zero per-target semantic interpretation; target-pack differences are channel inventories, not relation branches; the rail binds the projection program and the runtime witness without claiming pixel determinism; residue remains non-empty per family. |

Consider the [isolated-node probe](../../scripts/analytical-inventory/graph-occurrences/README.md).
Removing one of two isolates leaves every edge intact. Predict the surviving
node from the declared population, then check the result and each decoded
peer against that prediction. Counting edges misses the change. Comparing
the peers only to each other can miss a wrong source population.

That check establishes a distinction in the graph result. A claim about
navigation also needs an observed route to the surviving node. A claim
about transfer requires the receiving target to preserve that same identity
without reconstructing the population from incident edges. The FSDS thesis
requires this last kind of evidence even when the semantic core is settled.

## What this does not claim

- The construction and subtraction result applies to L0–L2. Bounded
  consumers and their runtime witnesses carry the scope stated in the
  [capability contract](analytical-capability-contract.md). Stage 2
  ratification, general enumeration and full realization remain open.
- It does not claim the field algebra is complete, and it does not claim every term in the appendix has earned its place. It claims the *layering* is right, expects the fields to grow, and requires each to carry a necessity witness before stage 1 keeps it.
- It does not claim that a case's prose is exhausted by its declared terms. The mechanical claim is narrower: every declared vocabulary reference resolves, the vocabulary equals this document's appendix, and no form name appears outside the colloquial field. Semantic completeness is what the structured relation representation of stage 1 provides; prose cannot.
- It does not tell anyone what "revenue," "temperature," "country," or "customer" *is* in the world. It can say a value has ratio semantics, a currency unit, temporal extent, aggregation rules, provenance, and uncertainty. That is analytical meaning, not denotation. Concept identity, causal structure, and source ontology are deliberately out of scope so that, if a later layer needs them, it is possible to tell which layer did the work.
- It does not claim "accessible charts." It claims a11y realization is a peer projection with declared, gateable coverage and a named ceiling.
- It does not claim rendered-pixel determinism, visual quality, or perceptual effectiveness. It claims derivation and projection determinism and type-licensed channel use.
- It does not claim the substrate is universal. The residue principle and the necessity requirement are the guards against that claim being made by accident.
