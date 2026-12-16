# Designer and Animator

This experiment executes a bounded subset of the [shared document model](../../docs/architecture/design/shared-document-model/README.md). Two independently authored histories exercise the same schema corpus and Vue compiler. The selected page revision and upstream design sources own the result. An HTML build is disposable.

## Run from the repository root

Use the repository's frozen pnpm install and Node 22. Build tokens and the code generator before the upstream probe. The browser probe needs the Playwright Chromium corresponding to the repository lockfile.

```sh
pnpm run tokens:build
pnpm --filter @fsds/codegen build
node packages/ds-contracts/document-model/verify.mjs
node --test examples/designer-animator/*.test.mjs examples/designer-animator/visual/*.test.mjs
node examples/designer-animator/inventory.mjs
node examples/designer-animator/browser.mjs
```

The browser command creates a fresh temporary directory and prints its path. Open `study.html` to scrub the sequence or `banner.html` to inspect the extracted Banner. The directory contains the comparison builds, PNGs, saved upstream inputs, emitted stylesheets and `report.json`. For a standalone build, choose a new file. An existing destination is refused.

```sh
node examples/designer-animator/compile.mjs /tmp/sequence.html
node examples/designer-animator/compile.mjs /tmp/banner.html banner
```

The original handoff is a separate input. Set `DESIGNER_HANDOFF` to the retained `designer-animator-rewrite-handoff` folder, then run `node examples/designer-animator/tokens/handoff.mjs`. It reads the original examples directory directly and fails if unavailable. This check is independent of the ordinary repository token validator.

## Verification and remaining work

This is the running list for the example. Each row names a check and its boundary. Update it alongside the behavior it describes.

| Outcome | Executed check and observation | Remaining gap and smallest next check |
| --- | --- | --- |
| Schema admission | [schema.mjs](schema.mjs) compiles 2020-12 references to the shared schemas. [adapter.json](adapter.json) names the external interface, parameter mapping, capabilities and source hashes. [banner.json](banner.json) binds a visual definition and its label and paints explicitly. [Projection tests](projection.test.mjs) reject a stale version, changed dependency bytes, unknown capabilities and the unsupported quiet variant. | The mappings target one Vue component. Add a second, structurally different mapping and test both against their actual component contracts before abstracting. |
| Editable page and history | [Document tests](document.test.mjs) replay revision 1 through 15. They check separate instance values, slot custody, restored track order, mixed transaction failure, stale revisions, undo and redo. The final pointer sample is committed as one edit. | Exercise actual pointer events and selection. Add general move, duplicate and reparent commands with reference repair. The duplicate test uses explicit insert and track operations. |
| Save and recover | [store.mjs](store.mjs) and the document tests exercise local file publication, a prepared journal, confirmation of the exact pending bytes, an intervening external write, and a damaged journal. | Single local writer. Kill a process around each sync and rename on the target filesystem. Add coordinated project persistence before enabling durable multi-file extraction. A digest comparison alone cannot exclude a racing arbitrary writer. |
| Visual authoring | [Visual checks](visual/index.test.mjs) start from empty sources, validate each page and project participant, compare the final page, definitions, tokens and manifest, and restore Banner extraction through revision 20. A redo restores Frame before the separately authored rename. Unmapped slot destinations fail before insertion. | The visual reducer handles the supplied operations in memory. Exercise multi-page transactions and general reference repair before admitting them. |
| Editable tokens | [Handoff check](tokens/handoff.mjs) compares source structure, types and samples. The palette edit moves the red pointer from 0.18 to 0.72, preserves the 240 ms reference, updates composite colors and rejects the malformed neighbors. A collision requires explicit review. | Implement the remaining Format representations, Resolver context and a namespace option. Check exchange through real workspace controls. The current importer handles the fixture subset, with bounded sRGB, units and composite forms. |
| Projected sequence | [Browser probe](browser.mjs) builds the selected first revision twice with a distinguishable later edit. Revision 2 changes the sampled position. Chromium observes offsets 0, 10, 19, 20 and 20 px at ticks 0, 10, 19, 20 and 99. The arrow appears at 20 and the second use begins at 100. With reduced motion Chromium jumps to 20 px at tick zero. A separate 1000 ms Button clip reverses from 40 to 20 to 0 px under the browser test clock. | Repeat interruption on a freeform badge and in a second rendering engine. Track evaluation covers linear translation, opacity and step visibility. The sequence and visual studies are separate documents. The browser probe observes one engine and a scripted clock, without a real-time frame pacing guarantee. |
| Visual output | The same probe renders a nested native Button at x 672 in an 800 px Banner. It measures 128 by 36 px, a 12 px radius, dark fill and white foreground. The clipping probe measures visible overflow on the default frame and hidden overflow on both selected clipped frames. The exact source and binding checks live in [visual/project.mjs](visual/project.mjs). | Qualify responsive Notice instances at 480 and 320 px, font metrics and arbitrary layouts. The current mapping supports one horizontal flow recipe. |
| Upstream owner | [Radius probe](upstream/radius.mjs) reads a scratch component token edit twice through FSDS IR and the Vue emitter. The project brand still wins at 8 px. Regenerating the changed default brand's Button design slot twice yields 13 px. A 17 px overlay disappears on discard and reload. The separate saved page build renders a disabled Saved button and a second enabled Continue button. Enter generates a native click on the second instance. | The probe uses emitter and brand generator APIs in isolation. Attach a real user project with its provider, detect stale rebuilds after save, verify process ownership and verify keyboard activation with a declared action. |
| Editor controls | [Inventory](inventory.mjs) checks named contracts, usage sidecars and Vue sources. Candidates include NavTree, Input, Label, Select, Accordion, Button, Tooltip, Popover, Dialog and Tabs. The named Canvas and Timeline candidates have no matching contract files. | Verify actual mounted controls. Implement canvas hit testing and focused timeline on one shared selection. Inventory checks names only. |
| Wider handoff | [Scenario crosswalk](../../docs/architecture/design/shared-document-model/handoff-crosswalk.md) describes the broader requirements. | Freeform vector editing, rich media, effects, agent permissions, remote collaboration and additional targets remain outside this schema experiment. Start with a locked-layer refusal through the shared edit API before exposing agent edits. |

## Ownership and limitations

The source and runtime contracts are experimental. Run the Node tests and browser probe explicitly. Root Vitest includes the package and showcase suites and does not discover this example's Node tests.

The [page reducer](document.mjs) consumes a header and an initialized document. The [visual reducer](visual/index.mjs) starts from empty sources and consumes coordinated project changes. Each rejects unsupported operations. Neither reducer writes generated component source. Preview samples and measured CSS stay out of both histories.

The compiler consumes trusted local fixtures. Its output destination is selected by the caller. The plan identifies selection and dependencies, while the CLI does not grant write authority from a plan path. The sequence adapter checks hashes for the fixture's selected sources. The visual history relies on the supplied project revisions and identity checks. Neither path packages the toolchain or authenticates external authors.
