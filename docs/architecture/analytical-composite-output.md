---
doc_id: ARCH-ANALYTICAL-COMPOSITE-OUTPUT-01
authority: architecture
status: active
title: Bounded analytical composite output
owner: "@darianrosebrook"
updated: 2026-12-20
governs:
  - packages/ds-codegen/src/analytical/composite-discovery.ts
  - packages/ds-codegen/src/analytical/projection.ts
  - packages/ds-codegen/src/analytical/composite-selection.ts
  - packages/ds-codegen/src/analytical/composite-artifacts.ts
---

# Bounded analytical composite output

The lane carries source-grain meaning through composition, selection, structured
readback and a browser realization. Its authority is the qualified relation and
the judged composition, rather than a chart name or a consumer's reconstruction
of rows. Stage-2 ratification remains open. This does not establish the [capability contract's](analytical-capability-contract.md)
M5 text/navigation peers or M6 hostile non-DOM transfer.

## Discovering ordered comparisons

[`discoverComposites`](../../packages/ds-codegen/src/analytical/composite-discovery.ts)
takes at least two qualified field readings in presentation order. Each reading
supplies its candidate channels. The target inventory separately states what
the consumer supports. A missing target channel therefore leaves an inspectable
unsupported result. An empty requested channel domain yields no assignments.

For each assignment, the search constructs one layer over all readings. It
also tries every cut between adjacent readings, including no cuts and all
cuts. Each resulting group is a single view or a layer sharing repeated
channels. The search repeats the groups over each grain coordinate carried
by the operands and tries shared and free policies independently per channel.
When a host cell is available, each candidate is also tried inside that cell.
The boundary excludes reordered readings, recursive panels, partial host
placement and autonomous selection of source fields or host programs.

The caller supplies a candidate limit. Only `complete: true` establishes
exhaustion of that finite domain. The search can grow exponentially with the
number of readings. A prefix cannot establish uniqueness or absence.

Readback selection judges the proposed tree. A selected readback and its
metric alternative share one carrier. A disagreement in numerical bounds
can leave the readback selected while the common metric remains unproven.
The [frozen oracle](../../scripts/analytical-inventory/composite-discovery/oracle.mjs)
specifies the expected alternatives independently of search order.
Run `node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/composite-discovery/replay.mjs`
from the repository root to inspect expected and observed membership, a
serialized pair of outputs and the interrupted search control.

The showcase's bounded observations and renamed comparison use discovery.
Their task fixes the partition, a shared positional scale and a retained
host. Only one eligible metric in an exhausted search permits the preview
to lower the paired selections. The interruption control clears both
outputs even when the prefix contains one eligible metric. The adapter
also constructs explicit control trees to exercise mutations, refusals
and placements beyond the discovery domain.

### Compare readings without a summary host

The **Period comparison** task asks for one shared positional group per
period. The [preview producer](../../scripts/analytical-composite-preview.ts)
supplies open and close from independently ordered populations. It does
not ask for a sum. Adding a host would introduce a separate aggregation
claim. Discovery enumerates the alternatives before the adapter filters
by the requested partition, grouping and scale. For this task, eligibility
means a structural match. Inspect each matched output's standing separately.

Run `node --import ./packages/ds-tokens/node_modules/tsx/dist/loader.mjs scripts/analytical-inventory/composite-discovery/interval.mjs`
from the repository root. Compare the emitted alternatives with the
[frozen expectations](../../scripts/analytical-inventory/composite-discovery/interval.json).
An interrupted search can contain a usable layer. It cannot establish
that the requested grouping has a unique answer.

In the analytical fixtures preview, switch from **Period comparison** to
**Reassigned closes**. The close at `["x/y","q1"]` moves from 6 to 5.
Totals by symbol and by period stay fixed, so checking both totals still
misses a stale assignment. Follow the view binding to the correct dataset
and compare the full key, bounds and mark there. A field with the same
name can also appear in the other snapshot.

**Different upper limits** retains the tables and withholds the common
metric. **Missing upper limit** leaves a premise unresolved. **Outside
interval** contradicts it. The [browser check](../../e2e/analytical-interval.ts)
changes inputs in one mounted preview and checks recovery. These examples
exercise supplied readings. They establish neither automatic choice of
fields nor a temporal trend.

## Boundary repair (`REL-COMPOSITE-OUTPUT-01`)

Qualification snapshots field declarations and freezes its own result. Grain
bindings preserve numeric/string identity, compare independently of field order,
and require complete readable bindings. A duplicated complete binding contradicts
uniqueness; an incomplete binding leaves it unproven. Omitted population evidence
is unproven, whereas an explicit empty population has nothing to realize.

Qualified field views consume the snapshot's transformations and units. They
check the target inventory and the same `CAPACITY` table used by atomic programs.
`REL_CHANNEL_TRANSFORMATION_UNSUPPORTED` is a projection-boundary diagnostic,
governed by that table and `readQualifiedPart`; it is not a corpus diagnostic or
a new stage-2 necessity claim. This path establishes cyclic licences only;
proportion/whole declarations remain insufficient for angle admission here.

Composition keeps every transformation requirement on each channel and every
task requirement. A heterogeneous channel has no representative transformation.
Embedding must host every requirement and discharge each carried task at the
cell baseline. A nested magnitude comparison cannot gain ratio comparability
from a truncated position baseline. Free scale profiles dominate shared profiles
when summarizing children. Contradiction dominates missing evidence and absent
support; all fault origins remain in the judgment's part record.

Qualified readback lowering requires a program minted by selection, including
at runtime when a caller casts the TypeScript type. Output is detached from the
frozen qualification. Its mutations cannot change the authority or standing.

The falsifiers are in
[`projection-boundaries.test.ts`](../../packages/ds-codegen/src/analytical/projection-boundaries.test.ts).
They failed against the preceding implementation. Existing composition fixtures
now place ratio values on luminance rather than nominal-only hue, and ratio
endpoints on position rather than ordinal-only order. These repairs establish
boundary behavior; they do not turn a retained judgment into an output carrier.

## Selected carrier and artifacts (`REL-SELECTED-COMPOSITE-CARRIER-01`)

`composite-selection.ts` lifts qualified operands into an immutable versioned
carrier: datasets retain their full qualified content, and view bindings name
those datasets by local custody references. The composition tree and every
judgment origin travel with them. Shared qualification objects have one dataset.
The carrier records the `compositeOutputBasis` source digest. That identity owns
projection, discovery, selection and recovery without extending stage-2 witness stamps;
it is attribution, not a correctness certificate or environment attestation.
`selectCompositeRealization` selects another format from the very same carrier
object without consulting or re-judging source declarations. Lowering accepts
only a minted selection and produces detached artifacts.

Structured readback carries the whole object. Metric output encodes numeric
values as coordinates under a declared finite positive scale, carries strings
and semantic metadata, and admits only scales that recover every numeric value
exactly. Its displayed views must belong to a carried bounded-range group;
their endpoints and members need interval/ratio authority and the same declared
single unit across the selected sharing scope. This format realizes position views under declared shared layer
and facet scales; other channels and free scales remain readback-only here.
Numerical unit conversion is outside this format. Different
snapshots may co-register by keys yet disagree on endpoint values: metric
selection leaves endpoint coherence unproven rather than choosing one snapshot.
Readback can report each distinct dataset without coalescing its values.

`composite-artifacts.ts` is browser-safe and imports analytical types only. Its
output-only decoders receive neither selection nor source. Tests serialize both
artifacts, recover equal complete carriers, and independently mutate a coordinate,
identity, range membership, panel binding and standing. Unknown wire versions
and malformed arithmetic refuse instead of manufacturing a recovered number.
This is bounded artifact preservation, not general ingress validation or a
certificate that a tampered artifact is lawful. Atomic host standing travels;
host-frame rendering and atomic-leaf output are outside this family.

## Delivery acceptance

| Obligation | Evidence required |
|---|---|
| A selected composite owns the full admitted values, grain bindings, field facts, view bindings, panels and derived ranges | An unfamiliar nested qualified-view → layer → facet → embed result retains those exact facts after source and request mutation |
| Consumers use selected carried meaning | Lowering accepts only a minted supported selection; rejected, undecided, unsupported and empty paths produce no artifact |
| Structured readback and browser output realize the same selected object | Independent output-only recovery agrees on values, key associations, endpoint/member relationships and panel membership |
| Output checks are sensitive | Value, association, range, panel and standing mutations each change the recovered observation; equal totals cannot mask changed association |
| A visual realization is observable | Playwright inspects actual SVG/DOM geometry and labels under a declared scale; a browser screenshot is inspected |
| Claims stay bounded | Stage-2 specs remain open; no endpoint roles, ordering, aggregation expansion, M5 or M6 acceptance is asserted |

## Browser consumer (`REL-COMPOSITE-BROWSER-01`)

The scratch route `#/scratch/analytical-fixtures` shows selected output separately
from its answer-free corpus inspector. A Node-side Vite provider calls the real
selector and emits both artifacts from one carrier. Its repo-owned witnesses
are not additions to the frozen analytical corpus. The browser imports only the
artifact module: it neither qualifies rows nor imports the evaluator at runtime.
The production build rejects emitted analytical evaluator modules. A temporary
runtime import of `CAPACITY` triggered that guard; restoring the consumer rebuilt
successfully. The development browser also checks its analytical module requests.

The recursive consumer follows carried embed/layer/facet paths, range membership
and typed panel keys. SVG endpoints and member marks use the metric artifact's
coordinates directly. Readback displays carried values and grain bindings, with
declarations and judgment origins available for inspection. An atomic host's
standing remains visible in the carried record; its frame is not drawn.

`e2e/analytical-composite.spec.ts` independently reads visible table cells and
measures CSS-pixel bounding boxes through the SVG screen transform. It checks
values, bounds, member association, population and typed panel membership;
numeric `1` and string `"1"` occupy distinct panels. Geometry, association, range,
panel and standing mutations each invalidate that observation. A renamed and
reordered witness uses the same consumer; refused, unproven, unsupported and
empty selections display disposition without geometry. These are Chromium
witnesses of this bounded format, not universal visual adequacy, general corpus
projection or whole-system M4 completion. Stage-2 ratification and M5/M6 remain
open.

## Corrective browser boundary (`REL-COMPOSITE-BROWSER-BOUNDARY-02`)

The original browser witness did not establish shared visible scale: a local
`viewBox` fit could recover correct numbers while changing comparison distances.
Its extent calculation also read a range's endpoint names from unrelated
datasets. Expanded inputs traverse real qualification, judgment, selection and
lowering; the selector admits the multiple-range and multiple-snapshot cases.
The correction therefore preserves their meaning at the consumer boundary.

Metric lowering now carries one `viewport` derived from each view's own dataset
and declared endpoints. All participating ranges use that extent, and nested
facets preserve equal available width. Missing required endpoints and extents
that overflow finite SVG coordinates stop metric selection explicitly. Readback
remains available. This is a required field of the current metric artifact;
previous generated artifacts need regeneration, not a carrier data migration.
The immutable carrier's version and meaning have not changed. The decoder remains
an artifact recovery function, not hostile-input admission.

Members retain dataset and composition-path view references. Visible binding
tables and legends identify those references; vertically separated members avoid
occluding coincident positions. Vertical order is presentation only. Readback
and metric dispositions are separate: free scales and contradictory endpoint
snapshots retain the successful readback while reporting the metric limitation.

[`analytical-observer.ts`](../../e2e/analytical-observer.ts) reads visible standing,
calibration, bindings, typed keys and readback cells, then measures screen geometry.
It imports no producer, decoder or analytical evaluator. Missing observations,
non-finite recovery, unusable transforms and missing or duplicate marks are faults.
Joins include dataset, view and typed key. Shared-scale checks compare the screen
mapping at two coordinates across every surface. Numeric recovery allows 1/1024
CSS pixel of bounding-box rounding, converted through the observed scale; this
does not claim arbitrary-precision raster output or universal visual adequacy.

The production witnesses cover a bare layer, embed/facet/layer, an additional
nested facet, multiple ranges with different domains, different endpoint names,
and distinct endpoint-coherent datasets with identical typed keys. Each runs at
two viewport widths. Renaming and row reordering remain covered. The nearest
counterexamples remove standing/calibration/marks/transforms, corrupt geometry,
range or panel association, swap datasets, and refit a smaller range independently.
That last control preserves recoverable numbers while breaking visible scale.

`pnpm run e2e:analytical` builds fresh production bytes, runs the browser suite,
then separately rebuilds with per-range fitting and a forbidden evaluator import.
It requires the former to fail the shared-scale observation and the latter to
fail the existing bundle guard. The dedicated
[`analytical-browser.yml`](../../.github/workflows/analytical-browser.yml) invokes
this command and uploads `tmp/analytical-browser-proof/`: revision and source
manifest, build hashes, command logs, browser reports, screenshots and traces.
Generated evidence is ignored, not committed. A local successful invocation
does not assert that the workflow has run remotely on that revision.

These are bounded Chromium witnesses, separate from the frozen analytical corpus.
They do not ratify stage 2, complete whole-system M4, implement M5/M6, draw atomic
host frames, introduce numerical unit conversion, or establish corpus-wide output.
