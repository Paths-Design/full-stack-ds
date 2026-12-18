---
doc_id: ARCH-SHARED-DOCUMENT-PAPER-001
authority: architecture
status: draft
title: Shared Designer and Animator document model
owner: "@darianrosebrook"
updated: 2026-10-02
governs:
  - packages/ds-contracts/document-model/
  - docs/architecture/design/shared-document-model/
---

# Shared Designer and Animator document model

This is a proposed paper model, not an implemented editor or a ratified interchange standard. It describes authored meaning before a canvas UI, renderer, host, or code target is selected. The schemas qualify original examples against a deliberately small candidate vocabulary; they do not enter component discovery, code generation, token builds, CI admission, or runtime evaluation.

Read [visual authoring](visual-authoring.md), [Button-to-Banner expected states](visual-authoring-expectations.md), [handoff crosswalk and named obligations](handoff-crosswalk.md), then [relationships and semantics](relationships.md), [composition authoring](authoring.md), [worked expectations](worked-expectations.md), then [design coverage](design-coverage.md). The machine-readable [design ledger](../../../../packages/ds-contracts/document-model/design-ledger.json) records what has and has not received a design. Its statuses describe design coverage, schema coverage, and runtime evidence separately. A schema-shaped record does not settle an open semantic decision.

## Confirmed product direction

- Designer supports broad freeform product design; Animator supports animation and compositing over the same editable objects.
- Component contracts describe reusable component semantics. Documents describe compositions, placed instances, pages, assets, and motion; they are a separate contract family.
- A scratch workspace page has a readable JSONL history. Shared dependencies belong to the Git project. Designer and Animator resolve the same authored token sources in that checkout.
- Creating a canvas object does not create a code counterpart. Prototype materialization is an explicit selection with an identified document revision, target, dependency context, and output ownership.
- Smart defaults remain referenced and inspectable. A local override changes its addressed use; clearing it restores resolution rather than copying a resolved value.
- Animator has a storyboard overview and a focused scene view. Both can add elements. Advanced timeline editing lives in the focused view's collapsible, resizable lower panel. Scene arrangement on the storyboard is independent of sequence time.
- Human and agent operations share edit ownership, revision checks, validation, and history boundaries.
- The representation aims to be inspectable, auditable, portable, and independent of a paid hosted service.

## Candidate files and authority

| File | Owns | Does not own |
|---|---|---|
| Project manifest | Page discovery, explicit dependency sources and selected revisions, token context, timebase | Component implementation, runtime readiness, Git synchronization |
| Page JSONL | Accepted authored transactions for one scratch workspace page | Pointer samples, measurements, arbitrary source edits, generated code |
| Reduced document state | Nodes, scenes, tracks, sequences, annotations at a revision | Independent authority when cached as a checkpoint |
| Default profile / reusable definition | Defaults and supported addresses for its declared kind/version | Every instance's local decisions |
| Token source | Typed source values, references, groups and metadata | Flattened renderer-specific substitutes |
| Prototype plan | Explicit selected revision/roots/target/dependencies/output intent | Automatic writes caused by canvas creation |
| Editor session state | Selection, viewport, focused scene, playhead, timeline panel size | Authored document meaning |
| Design coverage ledger | Requirement identities, design dispositions, missing decisions and proof obligations | Claims that schemas implement an editor |

The JSONL is authoritative for page edits. The manifest's dependency selection is authoritative for interpretation, so a page revision alone cannot reproduce a render: its project/dependency context must also be identified. Multi-file atomic saves and dependency snapshot custody remain open. Do not claim that a Git commit alone solves these concerns.

### Editing an application flow

The [Trailbook editor](../../../../examples/designer-animator/README.md) uses the project’s existing page files as its document. Keep authoring identity, preview identity and layout separate.

- The [router](../../../../examples/declarative-app/routes.mjs) discovers files and admits the routes. The [page host](../../../../examples/designer-animator/designer/page-host.mjs) projects each editable template once, starting traversal at the declared application entry. Dynamic rows can share one source path. A pointer must identify both the file and the authored child before a change is admissible. Child paths are local to a tree revision and can shift on a splice.
- A wire edits the source Button’s navigation member. Its target is a published page name, which can be a template such as `trail-{{id}}`. Bind the ID at execution for each record. Preserve any field assignment on the source. Reject a broken or unreachable graph before recording the edit.
- Create the destination and its incoming Button as one graph edit. A static page needs a source that survives an empty collection. A detail page needs a source in record scope. Append the Button inside the chosen `$each` Stack and bind a matching destination name such as `guides-notes-{{id}}` on both sides. The origin owns the return destination. The frame represents a template, even if no rows render.
- The host derives a nested filename from validated path segments and the route kind. It takes operation and column choices from the declared collection, checks the repeated Stack against the current source revision and validates the graph before preview. Only an approved save creates directories and exclusively publishes the new file. Check both the authored templates and navigation through distinct bound rows in the [offline Vue replay](../../../../examples/designer-animator/designer/flow-browser.mjs).
- Preserve the complete record identity across a repeat, its destination and the return link. A local ID can recur under a different ancestor. [Related detail expansion](../../../../examples/declarative-app/related.mjs) binds each branch against its own record and uses the ordered path keys to select children. The [Designer replay](../../../../examples/designer-animator/designer/related-browser.mjs) deliberately reuses local trip and item IDs under different hikes and checks both journeys in the rebuilt Vue output. A resource schema supplies fields and relationships. Offline rendering requires explicitly public examples and grants no access to account rows.
- Persistence is independent of application meaning. [FlowBoard](../../../../examples/designer-animator/designer/FlowBoard.vue) projects a template in board coordinates. The project sidecar `.designer-flow.json` stores a version and a map from page filenames to integer x and y offsets in unscaled pixels. A drag updates that map. Pins are measured inside the frame and translated with it. The camera, measured pins and sample strings are disposable. Deleting the sidecar must leave route discovery, Stack order, bindings and output unchanged.
- Synchronize a validated project revision, never a stream of partial JSON edits. The host checks saved app, resource and page bytes together. A clean session can adopt the replacement and invalidate prior child addresses and undo history. A divergent draft requires a decision. Keep the last usable projection through invalid saves and recheck every input when applying reviewed changes. The [preview session](../../../../examples/declarative-app/web.mjs) owns transient interaction state across a source refresh. A compiled HTML file remains a separate build artifact.
- The [binder](../../../../examples/declarative-app/validate.mjs) expands native templates once. Starter overrides are literal unless the source lists the admitted text field in `variables`. Resolve only those fields in the enclosing data scope. Keep token references, the recipe digest and the layout vocabulary separate from data substitution. The [layout adapter](../../../../examples/declarative-app/layer-design.mjs) admits a closed set of values for the Vue target. Lock and name are authoring controls. Visibility, semantic elements and layout affect the output.
- Drag feedback and drop use the same live client coordinates. Recompute geometry after scroll or reflow, and end capture on cancellation. Validate the resulting change against the source revision, including scope and ancestry. A moved subtree must keep its original expressions and behavior. A screenshot of the drop indicator cannot establish that.

The [flow replay](../../../../examples/designer-animator/designer/flow-browser.mjs) compares persisted coordinates after reopening, checks source navigation through the rebuilt offline client and exercises a failed reload followed by a valid save. With `--ide`, it also compares the open editor buffer with the saved page and changes that buffer through VS Code. The [workbench replay](../../../../examples/designer-animator/designer/structure-ide.mjs) compares moves with an independently constructed source tree. These cover application JSON. The scratch workspace log and motion schemas below have separate acceptance criteria.

## Candidate schemas and examples

The [schema directory](../../../../packages/ds-contracts/document-model/) contains `common`, `project`, `default-profile`, `definition`, `visual-node`, `motion`, `edit-operation`, `document`, `page-record`, `prototype-plan`, `paper-expectations`, `appearance`, `authoring-token`, `definition-source`, `extraction-correspondence`, `project-change`, `visual-expectations`, and `design-ledger` schemas using JSON Schema Draft 2020-12. Version `0.3.0` identifies this candidate, not a supported migration policy. Objects reject unknown core fields; future extensions require a deliberate versioned contract.

The [project example](../../../../packages/ds-contracts/document-model/examples/project.json) selects original token and default-profile files. The [document example](../../../../packages/ds-contracts/document-model/examples/document.json) contains two composition-owned frames, two independent Button instances sharing one definition, local arrow content, scene-local translation and visibility tracks, and two occurrences separated by an explicit cut. It has no generated-source address.

The [page log](../../../../packages/ds-contracts/document-model/examples/page.jsonl) describes initialization, addressed base/key edits, slot supply/reset, insertion and compensating undo/redo as proposed accepted transactions. The [prototype plan](../../../../packages/ds-contracts/document-model/examples/prototype-plan.json) selects a prospective adapter and output directory. Neither example performs persistence or starts an adapter. The component dependency is an original definition interface, not a working component package. The [visual-authoring examples](../../../../packages/ds-contracts/document-model/examples/visual-authoring/) add original Button/Banner bodies, source placements, scoped tokens, proposed project changes independent state tables, and bounded extraction compensation examples. Old 0.1.0 and 0.2.0 examples remain in Git; the current draft does not migrate or reinterpret them.

Run from the repository root:

```sh
node packages/ds-contracts/document-model/verify.mjs
pnpm run docs:check-claims
pnpm run docs:check-links
```

The verifier compiles schemas, validates original examples, and checks declared invalid neighbors. It also checks bounded original-fixture graph/revision/eligibility custody separately from schema validation. It does not replay transactions, resolve tokens, provide general graph admission, evaluate motion/layout, or execute prototype plans. Those omissions have explicit ledger entries and independent worked expectations in the semantics document.

## Foundation and prior art

The authorized input is the sibling Paths `apps/designer-animator-rewrite-handoff` specification plus the user's clarified document, defaults, storyboard, and shared-token requirements. No old application implementation, Figma dump, supplied image, or third-party fixture is included here.

RC's method informs the separation of design narrative, canonical data, composition, and a bounded runtime consumption contract. Its game entities and engine schemas are not transferred. FSDS contributes [component design bindings](../component-design-bindings.md), [box defaults](../box-model-primitive.md), and existing contract/IR/target boundaries, whose current implementation claims remain in the [snapshot](../../../current-implementation-snapshot.md).

Existing token, scene, timeline, and UI interchange formats offer adjacent vocabulary. This slice adopts no claim that one already covers the entire editor document, and no new standard status. Token source exchange must qualify the declared DTCG profile separately; the small token example here is not a conformance suite.
