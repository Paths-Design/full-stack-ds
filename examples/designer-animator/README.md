# Designer and Animator

This experiment executes a bounded subset of the [shared document model](../../docs/architecture/design/shared-document-model/README.md). Two independently authored histories exercise the same schema corpus and Vue compiler. The selected page revision and upstream design sources own the result. An HTML build is disposable.

## Start with Trailbook

Run these commands from the repository root with Node 22 and the frozen workspace install.

```sh
D=examples/designer-animator/designer
pnpm --filter @fsds/vue build
node "$D/build.mjs"
node "$D/serve.mjs"
```

Open the printed loopback address. Designer starts on the populated [Trailbook home page](../declarative-app/pages/index.json). **Apply & save** writes to this checkout. Pass a project directory to edit a separate project, or a directory and a page such as `examples/declarative-app route.json`. A standalone screen project has its own `design.json`.

1. Choose **Library → Theme**. Select Day or Night, then Accent. Enter a six-digit hex color and apply it. The canvas and all references to that palette entry update together. Dimensions are shared by both modes. Use **Components** to return to the insertion list.
2. Choose **Preview**. Try the filter, open a hike, choose **Plan this hike**, and check the destination. Switch themes in the app. **Back to editing** returns to the draft. Preview's navigation, field values and theme switch are temporary. **Open JSON** belongs to the compiled app.
3. Use **Review & save** to inspect each change and compare the authored inputs. Apply, or return to editing and undo. A theme-only save changes `app.json`. A local component override changes its page.
4. Choose another page in **Layers** after saving or discarding changes. A dynamic template opens on its first record. With an empty collection the editor shows sample text and the running app starts at its entry page.

### Edit and play a flow

Select a layer to open Properties. Click the empty canvas for **Show grid** or select the frame title to return to the page Stack. Fold Stacks in Layers, or search to find a child across folded groups. The lower left readout gives the pointer position relative to the page in unscaled pixels. Pan with the hand, reset with the zoom percentage, or double-click the canvas background to fit.

The sun changes the editor only. Day and Night change the sample on the canvas. Use **Library → Theme** to change the application's authored palette. With a clean page **Review & save** shows its source without offering a write. The Layers revision counts operations in this editor session.

Use the same controls in the browser and the VS Code panel. Choose **Prototype** to see the published Vue pages. Each frame shows a page template. The top-right **Preview** starts at the application entry in Prototype and on the current page in Design. Return with **Back to editing**. Drag the background to pan, zoom with the dock, and double-click a page to work on its layers.

Drag a frame by its title or paper with the Select tool. Escape cancels the move. The hand pans the board. Releasing a saved frame writes its position immediately to `.designer-flow.json` beside `app.json`. **Fit canvas** brings distant frames into view. **Auto arrange** clears saved coordinates. These changes are independent of page undo and save. Share the sidecar if the team wants the same board. Frame identity follows the filename.

To add a destination, open the page that should link to it. Choose **Prototype → New page** or the plus next to the page selector. Enter “Field guide”, check the route `field-guide` and change the button label to “Open guide”. Choose a static source in **Link from**. A detail template defaults to the start page so the new route stays reachable with an empty collection. **Add & connect** appends a Button to the chosen page’s root Stack and shows the new frame with a link back. Try **Preview**. You can move the draft frame, undo creation or discard it without creating a file. **Review & save** shows both the source change and `pages/field-guide.json`. Apply, then double-click the new page to edit it. Save or discard before creating another page. Use a slash in **Route** to nest a static page, for example `guides/field-guide`.

To create a detail page, choose **New page → Page type → hikes · Collection detail**. Enter “Field notes”, set **Route** to `guides/notes`, **Heading** to `{{name}}`, **Body** to `{{description}}`, and the button label to “Notes”. Check that **Link from** shows `index.json`. Choose the repeated item if there is more than one. **Add & connect** creates a draft `pages/guides/notes/[id].json` and a single Button in the repeated Stack. **Preview** opens the list. Try Notes on different rows and return with Back. **Review & save → Apply & save** writes the new template and the list change. Open the frame to continue editing its fields.

The primary collection comes from `app.json`. The list needs a repeated Stack. A detail frame can show sample values when there are no records. Preview runs the actual empty state.

#### Follow a trip to a packing item

In **Prototype**, create and save these pages in order. Use **New page**, set the fields below, then **Add & connect → Review & save → Apply & save** for each. Enter only the new route segment. Designer inserts the ancestor folders and displays the full filename before saving.

| Page type | Page title | Route | Heading | Body | Link from | Button label |
| --- | --- | --- | --- | --- | --- | --- |
| trips · Child of hikes | Trip details | `journeys` | `{{meeting}}` | `{{date}}` | `hikes/[id].json` | View trip |
| items · Child of trips | Gear details | `gear` | `{{item}}` | `{{ready}}` | `hikes/[parent]/journeys/[id].json` | View item |

Choose **Preview** on the board. Open Fern Hollow, Cedar bridge and Water filter. Go back twice, return to All hikes and try Mirror Tarn, Lake overlook and Trekking poles. West gate has an empty packing list. Properties shows how the route parameters on each generated Button carry the selected record. To edit the returned fields, open the detail frame.

These read-only pages use the public `examples` rows in [resources.json](../declarative-app/resources.json). Keep private data out of that file. The account list and editor routes belong to the server, so choose distinct paths. Use the Vue build for a project containing these pages.

Run `node "$D/related-browser.mjs"` from the repository root after building Designer, with `D=examples/designer-animator/designer`. Add `--ide` to author in the VS Code extension host. The replay prints the disposable project and evidence directories, reopens the child and checks the rebuilt HTML offline.

To add a second way into each hike, select **Details →** on the home canvas. Choose **Add Button here** in the dock. In **Properties**, choose **Insert variable**, type `Discover `, insert `{{name}}` and apply the template. In **Prototype**, drag the new button's pin onto the hike detail frame. The **Interaction** control also lets you select a destination by keyboard. Check the path and the authored name in Properties, then play from home and try two different rows. Save and inspect `pages/index.json`. The button should carry `"goto": "trail-{{id}}"`. A single edge represents every row generated from that source button.

Use **States** for a temporary interaction and sample-data sheet. The canvas tools support selection (V), pan (H or hold Space), adding a Stack (F), Text (T) or Button (B) to the selected container, grid, zoom and fit (1). Select a layer to name, hide, lock, duplicate or delete it. Choose the HTML element on Text or Stack. In a free Stack use the child X and Y fields. The Layers order remains the reading order. Review the source before saving. A locked ancestor blocks changes inside it.

Run `node "$D/flow-browser.mjs"` and repeat with `--ide`. Each run uses a disposable project. Inspect the flow screenshots, `observations.json`, authored `index.json` and `[id].json`, `notes-*.png` captures, build log and offline `Trailbook.html` in the printed directory. Run `node "$D/page-ide.mjs" --structure` to compare pointer traces, the moved subtrees and the rebuilt app. Re-run with your own split-editor size if a drop misses.

### Sync Designer and the IDE

Open the same local app folder in Designer and your IDE. Save a change to a headline in `pages/index.json`. The browser and extension check saved project files while idle, roughly once a second. A valid change updates the canvas, board and running preview. Preview retains its theme, form values and current destination when available. A source refresh starts a fresh editing history. To see the other direction, **Apply & save** in Designer and inspect the clean JSON buffer in VS Code. A standalone `Trailbook.html` needs a rebuild to ship the edits.

A partial or invalid save leaves the last usable view on screen. Fix the JSON and save again. An unsaved Designer draft blocks automatic source replacement. Preserve the changes you need before choosing **Reload…** and confirming discard. The extension checks dirty project buffers in its own window. The browser sees only disk. Keep a single writer during publication. Inspect `published.json`, the IDE replay’s `workbench/received.json` and `workbench/edited.json`, `layout.json` and the conflict screenshot to distinguish a file write from an observed refresh.

## Edit a Trailbook page in VS Code

After building Designer, open a single trusted local workspace. Use a new development window so the extension host and inspector come from the same checkout.

```sh
code --new-window --extensionDevelopmentPath="$PWD/$D/extension" "$PWD/examples/declarative-app"
```

Run **FSDS: Open Designer** with a page active, or invoke it from the page’s Explorer menu. From the app folder or repository root, running the command without a selected page opens `pages/index.json` when available. Use **Review & save** then **Apply & save** inside Designer. Closing the panel discards its in-memory draft. Rebuild from the repository root with `pnpm --filter @fsds/declarative-vue build` and open `examples/declarative-app/dist/Trailbook.html`. Choose **Plan a hike** to see the route page.

- The [page host](designer/page-host.mjs) discovers the public templates through the app router. Edit literal text, field labels, placeholders and the available presentation choices. The layer list includes repeated and empty branches. Repeated edits affect every record. Ordinary copy edits keep interpolation names and order intact. Use **Insert variable** to edit the expression explicitly. A list row or detail has record fields, regular pages have collection summaries, and the empty branch has neither.
- In **Library**, drag an item marked **Ready to insert** onto a Stack. A line shows the insertion point along its layout axis. Drag an existing child on the canvas or in **Layers**. Drop on the center of a Stack row to append, or near a row edge to insert beside it. **Esc** cancels. Alternatively select a Stack and click a library item, or use **Parent Stack**, **Earlier** and **Later** in Properties.
- A new Stack starts with editable text. Input and Switch include their labels and fresh field names. Move a control together with its Field. A new Button toggles the theme. Change it to a navigation or another supported action in **Interaction**. A button that assigns field values must retain a destination. The project must stay reachable from its start page, including with an empty collection. Keep at least one child per Stack and move repeated children within their original template. The frame shows the resolved heading and measured size. Properties retains the authored bindings.
- The canvas uses the [Vue renderer](../declarative-app/vue/render.js) with selection in place of activation. Edit the header, existing route filenames, state assignments, data operations, field identity and server-only pages in JSON. Try interactions in Preview and check them again in the built app. An empty dataset uses sample values for detail preview.
- Review lists the operations. Expand **Compare page JSON** for the source change. Designer stages the selected page, any new page, its optional position and any shared changes to `app.json`. It checks the original inputs before publication. Other readers can observe intermediate files during replacement. If `.designer-page-pending` remains after interruption, keep the project closed, inspect the listed files and reconcile their before and after text. An absent before value identifies a creation. Verify every file and the route graph before clearing the marker.
- In a standalone screen with an outdated host warning, use **Code & save** for changes you want to keep before restarting that host and reopening the same project. Never initialize over an existing screen.

Run `node --test "$D"/*.test.mjs`, `node "$D/page-browser.mjs"` and `node "$D/page-ide.mjs"` after building Designer. The IDE replay uses the macOS Code executable or `DESIGNER_CODE`, disposable profiles and an app fixture under ignored `tmp/`. It toggles between the two expected route copy and Back variant pairs to exercise a real change on each run. The scripts print the artifact directories. The IDE capture includes the inputs, build logs, compiled HTML, browser observations and VS Code screenshots for the edited page. Run `node "$D/page-ide.mjs" --structure` to drag a Divider, the bound trail facts and the planner button into the detail sheet. The same replay adds a Button to that sheet and drags it into the horizontal actions Stack. Compare the saved raw template and the rendered children for each hike in the rebuilt Vue app, then exercise both buttons.

## Browse the FSDS library

Open **Library** in either editor. Search by component name, description, variant or slot. Try `dialgo` for Dialog, or filter by category. Click the name to insert into a frame or Stack. Click the information icon to inspect the contract. The usage picker shows the authored JSON tree for each available example. Inspecting a component leaves the draft unchanged.

Every FSDS contract has an insertion in both libraries. [Page recipes](designer/structure.mjs) create editable app nodes where supported. Field creates a labeled input with a fresh binding. The [screen definitions](designer/variants.mjs) distinguish the freeform Text layer from FSDS Text. For other components the [starter loader](../declarative-app/starters.mjs) selects a named usage example and adapts its assets, links and initial state for offline use.

### Edit a component

Select a Card and set **Density** in **Properties**. In **Layers**, choose **Description** under the Card and edit **Content**. Choose **Actions** and then the nested Button to change its variant or copy. The same parts are accessible from **Slots & content** in Properties. Use **Reset** on an override to inherit the definition again. Undo and redo use the ordinary document history. Save from the review dialog and rebuild the Vue target.

For a Walkthrough, **Title** and **Description** edit the first step. Select later steps in Layers to edit their copy. **Next Label** and **Progress Label** apply across steps. Reset them to restore automatic labels. Previous stays disabled at the start. For an Image, clear **Alt** to mark it as decorative.

The [property projection](../declarative-app/properties.mjs) combines contract members and variants with the actual usage tree. Named slots, compound parts and children appear in their authored hierarchy. A declared styling part alone does not establish a child outlet. The composition moves as a unit. Edits cover its exposed scalar properties and content. Inserting new slot structures, replacing components, authoring callbacks, changing identifiers, loading external assets and wiring app data are outside these controls.

The page stores overrides in the selected node's `edits`. Standalone screens store them by instance ID in `design.json`. Each set includes the digest of the original recipe and a map of values keyed by usage path. The host rejects mismatched definitions and unknown paths. Reconcile an edited recipe against its source if its definition changes. The [page host tests](designer/structure.test.mjs) exercise changes, rejection and reset. The [screen tests](designer/roster-insertion.test.mjs) cover independent instances, locks, escaping and review impact.

For example, a page saves `{"fsds.Dialog":{"usage":"starter"}}`. The Vue build resolves the reference from the repository's installed usage catalog. Changing that catalog can change the next build. Use **Open Dialog** in the rebuilt app to exercise it. Overlays stay closed during editing. Standalone projects save the definition ID and emit the selected trees with a [Vue renderer](../declarative-app/vue/starter-runtime.mjs) inside `Design.vue`.

**Use the Vue build for pages with starter references, Vue property overrides, layer design values, the no-action choice or appearance bindings.** The portable checker, SwiftUI, Svelte and server publication reject those pages. Keep to portable nodes for shared apps. The [insertion replay](designer/insertion-browser.mjs) runs with `node "$D/insertion-browser.mjs"` after the Designer build. It exercises Card density, interactivity and description, Tabs appearance and Progress value. It edits disposable projects and retains the saved inputs, compiled apps, screenshots and `insertion.json`. The VS Code structural replay also edits the size, title and nested footer Button of a Dialog and exercises it on every rebuilt detail page.

The [Designer build](designer/catalog-build.mjs) uses [contract discovery](../../packages/ds-codegen/src/contracts-fs.ts) to bundle metadata and usage examples into the editor. After adding contracts, run `node "$D/build.mjs"` from the repository root. Save any open draft before reopening Designer.

### How the editor uses FSDS

The [Vue page editor](designer/PageEditor.vue) uses Stack for the panels, navigation and toolbars. Select a Stack and choose **Add component** to open the [shared Library](designer/LibraryList.vue). Inspect the button in DevTools to see the generated Button markup with `data-fsds-component="button"`. The component details, discard prompt and save review use Dialog. Open **Compare page JSON** in the review to exercise Details. The inspector wraps the native multiline editor in an FSDS Label to preserve multi-line copy.

### Edit component appearance

Select an FSDS instance in **Layers** and open **Properties → Appearance**. For Input and Switch, select the control within its Field. Choose the rule for the part, state or variant you are styling. The selector changes which binding you edit. It does not activate the state. Use Preview to exercise the interaction. For example, an interactive Card uses its hover fill while hovered. The active AlertNotice status can override its base fill. Select that status to change the visible color.

Try Button, Card and Dialog together. Choose **Modal** for Dialog.

1. Set **Fill** to **Accent** on two instances. Use **Edit shared** on either one. Check the theme and scope shown before saving the draft value. Changing a color updates that palette entry in the selected mode. A shared dimension has one value across modes.
2. Set **Corner radius** to **Custom value**, enter `17` and apply it. The instance keeps that radius in both themes. **Reset** deletes the override and restores inheritance. To follow a project token again, select its name.
3. Review the changes and apply them. For a page, inspect the node's `bindings` in `pages/` and the changed leaf of `app.json`. A shared edit can affect **other pages and application styles** even if they are absent from the canvas. For a screen, inspect `design.json` and its generated `Design.vue` together. Keep behavior in the host.
4. Reopen the project, rebuild Vue and switch themes. Check the actual Button and Card, then open the Dialog and check the modal. The standalone fixture follows the OS color scheme. A custom consumer can pass `theme="day"` or `theme="night"` to a screen with bindings.

A page node can carry a token reference and a literal side by side. The [validator](../declarative-app/binding-values.mjs) admits opaque sRGB and whole pixel dimensions from the supported fields. A property or slot edit remains in `edits`. No CSS, selector, resolved preview value or editor state belongs in a token reference.

```json
{
  "bindings": {
    "button.design.root.background.fill": {
      "kind": "token", "sourceId": "project.palette", "path": "accent", "valueType": "color"
    },
    "button.design.root.shape.radius": {
      "kind": "literal", "valueType": "dimension", "value": { "value": 17, "unit": "px" }
    }
  }
}
```

For a screen, the same map is under `bindings[instanceId]`. The day palette uses the screen's existing `tokens`. The screen stores its night palette and dimensions in `appearance`. Legacy frame and text fills retain their existing palette behavior. These controls cover the selected component surface and its exposed parts. They do not edit the library definition or arbitrary descendants of a starter.

**Contributor checks** after the Designer build

- Run `node --test "$D"/*bindings.test.mjs` for the roster, typed references, rejected edits, page scope and undo. The roster test compares discovered style slots against the design property registry.
- Run `node "$D/trailbook-browser.mjs"` for the default page, Library, draft preview, page selection, save and offline rebuild. Compare `observations.json`, `app.json`, and `Trailbook.html` in the printed directory. Append `--ide` to exercise the default command, theme draft and interactive preview inside VS Code.
- Run `node "$D/insertion-browser.mjs"` for both editors. Compare `insertion.json`, the sample and observation JSON files, the saved inputs and the day and night screenshots. This tests representative consumers per contract. A mapped slot can still be hidden by an inactive selector. See [design token architecture](../../docs/architecture/tokens-architecture.md#authoring-a-component-binding) for the evidence required to expose another slot.

## Designer MVP

The goal is to take a single screen from a blank canvas to reviewed Vue code in a local project. Designer and Animator are separate applications. Designer owns visual edits to a bounded [shared document](../../packages/ds-contracts/document-model/document.schema.json) snapshot. It refuses other page shapes, including motion and unrecognized fields. The sequence study below exercises the motion side separately.

From the repository root with Node 22 and the frozen workspace install, choose a new local folder for the project. The default below lives under ignored `tmp/`. Keep any work you want to retain in a project of your own.

```sh
D=examples/designer-animator/designer
pnpm --filter @fsds/vue build
node "$D/build.mjs"
node "$D/init.mjs" tmp/designer-screen
code --new-window --extensionDevelopmentPath="$PWD/$D/extension" "$PWD/tmp/designer-screen"
```

In a trusted local project window, run **FSDS: Open Designer** from the command palette. The extension runs from this checkout and uses its dependencies. The same editor runs in a browser with `node "$D/serve.mjs" tmp/designer-screen`. Open the printed loopback address. Save open work before switching versions. Restart the host as well as rebuilding the editor when updating it. Run init only for a new folder.

1. Add the starting frame or press F and drag. Pick T for text or B for an FSDS Button and click inside the frame. F draws another frame inside the frame under the pointer. Library inserts into the selected frame or the selected layer's parent.
2. Select with V, drag, nudge with arrows or edit values in Properties. Drag the frame's lower-right handle to resize. H pans, 1 fits the screen. Use Undo, Redo and Preview in the top bar. Escape exits Preview.
3. In **Properties → HTML element**, choose an element for the selected frame or text. For example, a card can use `article`, a title `h1` and a description `p`. Use the level that fits the surrounding page. Changing a font size or renaming a layer does not choose its meaning.
4. If a layer disappears past the frame, select it in Layers, press V and drag the blue rectangle or its size label. **Bring into frame** also recovers layers outside the viewport by moving each overflowing axis to the nearest edge. Oversized content can still clip. Unlock the layer and frame first.
5. Choose a palette binding or a custom hex color. Editing a shared color affects its consumers. Layer locks block edits including shared color changes. Locks are editing aids that a local editor can unlock.
6. **Code & save** shows the previous and proposed Vue source and proposed JSON. **Apply & save** publishes both. Reopen to load from disk. Save before closing a VS Code panel. Selection, camera, draft edits and undo history live in the session.
7. Check the saved component and its caller, then build the local consumer with the example adapter. The preview command serves its compiled files.

```sh
node "$D/check.mjs" tmp/designer-screen
pnpm exec vite build tmp/designer-screen --config "$D/vite.config.mjs"
pnpm exec vite preview tmp/designer-screen --config "$D/vite.config.mjs"
```

### Layout and reading order

Expand each frame in **Layers**. In Properties, **Free** uses parent-local pixels. **Col** and **Row** use the [Vue Stack](../../packages/ds-vue/src/primitives/Stack.vue) with the chosen semantic tag as its root. Set gap, uniform inset (padding) and distribution. Fixed frames and intrinsic items keep their size. Overflow clips. Choosing Free on a visible Stack records the displayed local positions of its visible children rounded to pixels. Hidden children retain their stored coordinates. Undo recovers the original flow settings.

Drag a layer onto a frame on the canvas. A highlighted frame receives the layer and the insertion line shows its new position in a Stack. A canvas drop into a free frame converts the dragged top-left into that frame's coordinates. In Layers, drop in the middle of a frame to append, or near the top or bottom of a row to insert before or after. **Reading order** also offers a parent selector and Earlier / Later controls. Moving via the list or parent selector into another free frame starts at (16, 16) px. Arrow keys reorder Stack items or nudge free layers. A frame must be empty before deletion.

The ordered child references in [the document](../../packages/ds-contracts/document-model/visual-node.schema.json) determine the layer list, [canvas](designer/Layer.vue) and [generated Vue](designer/emit.mjs). [Flow](../../packages/ds-contracts/document-model/appearance.schema.json) carries axis, distribution, gap and padding. The adapter checks canonical preorder, single ownership and identity on every edit. It does not infer order from positions. A free layout can still disagree visually with the reading order.

[Search](designer/search.mjs) ranks names with spelling tolerance and literal matches on tags and category. For layers, tags include element, copy, Button variant and layout direction. Category is the layer kind. Results show ancestry, include collapsed descendants and leave saved order and disclosure state alone. Clear the query to drag rows again. Library has a separate search. Tokenization uses ASCII letters and digits.

### HTML and the design system

The [web adapter](designer/elements.mjs) defines the available tags by layer kind. The project stores non-default choices under `html`, keyed by the same node IDs as the shared document. This keeps web metadata outside the animation graph. Untagged frames and text retain their `section` and `span` defaults. FSDS Buttons retain native button semantics and application-owned actions. The generator accepts no arbitrary tags or HTML strings. Static text stays escaped. The adapter preserves visual styles and child order. It cannot infer a correct heading hierarchy or reading order from coordinates.

The [Designer interface](designer/Editor.vue) uses generated Vue Buttons for actions, Select for HTML and fill, Input for search and buffered text, Checkbox for the disabled state and Divider for toolbar separators. The [draft field](designer/DraftInput.vue) commits on blur. The workspace uses native number and color inputs and a native review dialog. The layer list, pointer interactions, icon paths and panel layout are example code. [Workspace styles](designer/editor.css) adapt control spacing and colors to the editor.

Button size and variant options come from [the Button contract](../../packages/ds-contracts/components/Button/Button.contract.json). Non-default choices live in the project's `instances` map by node ID. The example's shared Button definition has a different tone vocabulary. This Vue adapter keeps that distinction explicit. Primary uses the authored fill. Other variants use their FSDS colors and retain the primary paint for switching back.

Open **States** to try a selected Button's label, size and variant or a default sample. The [state sheet](designer/StateSheet.vue) has live pointer and keyboard feedback, a disabled comparison, a read-only input and editable example values. The labels and validation messages are fixtures. Editing them does not mutate the project or connect events to application data.

### Components and the saved application

Build the [Vue package](../../packages/ds-vue/package.json) before using the package target. Insert **AlertNotice** or **Badge** from Library to opt the screen into that target. The review shows the import changes. The generated component uses the Vue package and token stylesheet. The host also accepts the original Button-only projects with their local adapter imports.

[Registration](designer/variants.mjs) combines contract variants with the supported boolean fields, defaults, event and slot mapping. [Vue views](designer/web.mjs) supply the actual components. Properties edits one instance. Reset restores its mapped default. Component definitions are read-only in Designer. Edit upstream contract inputs in the repository and regenerate for definition changes.

A Notice has a title parameter and an ordered body slot. Select the Notice to insert body layers. In Layers, drag a compatible row onto a Notice to change its owner. Title and body render as children of the default Vue slot. Buttons and Notices emit the instance ID. The caller decides what to do with it. Use **Fixed**, **Hug** or **Fill** for a component in flow. A column fills the cross axis and a row shares the remaining width. Component height is intrinsic. Moving to free layout drops flow sizing. Undo restores the earlier layout.

**Preview** shows the editor draft. **Saved project** embeds an explicitly started or attached local application in the browser edition. It uses that project's installed packages, message provider, styles and callbacks. The [observer](designer/runtime/project.mjs) compares the saved source with the generated bytes, checks the Vue and entry transforms, and compares the source fingerprint mounted by each browser with the saved Vue file. The fingerprint is added by the dev adapter, outside the saved file. A current badge is a local observation. It cannot certify every module, a production build, or the health of another tab.

With a saved selection, **Animator** opens [read-only inspection](animator.mjs) of the same node in the same revision. Select another target or return to Designer using the ID in the link. This is a snapshot handoff. The editor refuses motion tracks and has no live selection bus.

```sh
node "$D/notice.mjs" /tmp
# Use the project in the printed notice directory
node "$D/runtime.mjs" /tmp/notice-XXXXXX/project /tmp --prepare
# Use the independent project printed by the preceding command
node "$D/runtime/serve.mjs" /tmp/runtime-XXXXXX/project
# To attach, supply the same folder and the running adapter's project URL
node "$D/runtime/serve.mjs" /tmp/runtime-XXXXXX/project http://127.0.0.1:PORT
```

Use only trusted local projects. The [fixture](designer/runtime.mjs) packs workspace outputs into local archives without package lifecycle scripts, substitutes the local iconography dependency and installs into a fresh directory. It needs the package store or registry access. Run without `--prepare` to exercise edits and faults in a disposable copy. The launcher uses an explicit Vite adapter. It does not discover arbitrary application commands. Closing an attached launcher leaves the owning server running.

### Original editor handoff and gaps

Source coordinates below refer to `paths-design-suite/apps/designer-animator-rewrite-handoff/` in the adjacent project. The handoff describes goals. Its screenshots do not establish implementation. The state examples also include the requested demonstration cases.

| Source and surface | Demonstrated here | Next observable check |
| --- | --- | --- |
| `interface.md` · Designer workspace and canvas | Shared selection, collapsed frame rows, inherited lock and visibility cues, filtered paths, grid toggle, pan, zoom and preview | Add keyboard panel navigation, a scale tool and saved panel positions. Check the selected object stays reachable at the minimum supported width. |
| `interface.md` · Contextual inspector | Single selection, pixel units, linked radius, Stack placement, overflow notice, palette and custom paint | Add mixed selection, per-side values, constraints, stroke, rotation, richer typography, reset and missing-binding repair. Verify a mixed field never overwrites untouched values. |
| `interface.md` · Interaction states and `project-runtime.md` | Dirty preview, one-writer checks, unsaved buffer and stale file refusal | Check cold start and runtime exceptions in an unrelated project. Preserve a last good snapshot if the app itself can no longer mount. |
| `README.md` · Components and `acceptance.md` §§2, 5 | Nested Stack, Button instance properties, live interaction samples and illustrative input states | Trace through the consuming project’s theme to the upstream token source. Verify world-preserving reparenting with a motion track. |
| `acceptance.md` §1 and `interface.md` · Animator | Editable single-line text, frames and Button instances | Add vector and image editing, multiline text, grouping with multiselection and synchronized live selection with Animator. Check redo restores target identities. |

### Ownership

[The editor](designer/Editor.vue) sends intents over [a transport](designer/transport.mjs) to [the host](designer/host.mjs). The workspace directory comes from the local command or [extension](designer/extension/extension.cjs). Only `design.json` and `Design.vue` are publication targets. The first contains the canonical source snapshot with palette tokens and lock metadata. The second is a generated component that emits an action carrying the selected instance ID. The [application entry](designer/project/main.mjs) owns the response. [Vite aliases](designer/vite.config.mjs) map the generated imports to this checkout's Vue Stack, Button and CSS. This is an opt-in project arrangement. It cannot infer ownership of arbitrary existing application code or round-trip edits made directly to the generated component.

[The adapter](designer/model.mjs) requires an exact round trip through its supported view and validates the shared schema, dependency references, palette and graph. [The emitter](designer/emit.mjs) maps the root position to document pixels and child positions to frame pixels. The viewport fits the frame independently. A frame moved away from origin may be outside the application's viewport. Single-line text and Buttons size to content. Overflow clips to the frame.

Use a single local writer. Opening requires canonical JSON and matching generated bytes. Review and apply check disk revisions. The extension checks dirty buffers in its own window. Concurrent external writes during replacement, other windows' unsaved buffers and power loss are outside this guarantee. A pending marker blocks reopen. Stop writers and preserve a copy before recovery. Run `node "$D/persistence.mjs" PROJECT` to inspect the pending pair. Append `previous` or `next` only after reviewing the choice. The [host](designer/host.mjs) verifies the journal, both source pairs and the observed files. A mismatch requires manual reconciliation.

### Replay

```sh
node --test "$D"/*.test.mjs
node "$D/dismiss.mjs" /tmp
node "$D/matrix.mjs" /tmp
node "$D/notice.mjs" /tmp
node "$D/runtime.mjs" /tmp/notice-XXXXXX/project /tmp
node "$D/recovery.mjs"
node "$D/layout.mjs"
node "$D/scenario.mjs"
# Use the project directory printed in the browser scenario's runtime.json
node "$D/ide.mjs" /tmp /path/to/screen-run/project
```

[The consumer check](designer/check.mjs) verifies the source and output pair, then invokes the Vue package's strict TypeScript settings with JavaScript checking enabled and confirms that the generated SFC, application entry and the appropriate Vue source or package declarations participate. The original target uses example Vite aliases. A successful check does not qualify arbitrary projects.

The [browser scenario](designer/scenario.mjs) creates a fresh fixture, drives Chromium, builds the saved project with Vite and writes screenshots, `runtime.json`, the project, its build and an offline `app.html` under the printed directory. The [IDE scenario](designer/ide.mjs) uses an isolated VS Code development profile on macOS, authorizes the new test workspace in that profile, drives the webview and rebuilds an independent copy. It defaults to the installed macOS application binary and accepts `DESIGNER_CODE` for its location. It requires a graphical session. Supply the browser fixture for the heading and action checks. Without a fixture it exercises an empty project.

## Shared model studies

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
| Vue page save | [VS Code replay](designer/page-ide.mjs) edits a route paragraph and the Back variant, reviews both changes and checks all other source bytes. Reopen in a fresh profile and refuse a save over a dirty JSON buffer. [Host tests](designer/page-host.test.mjs) check stale reviews, source conflicts, escaped literals and dynamic template bindings. | Check cross-window editing with competing writers before supporting concurrent saves. |
| FSDS library | [Library replay](designer/library-browser.mjs) checks inspection, category filters and insertion coverage against filesystem discovery. [Screen](designer/roster-insertion.test.mjs) and [page](designer/structure.test.mjs) tests verify persistence and ownership. [Browser replay](designer/insertion-browser.mjs) checks mounted components, save, reopen, rebuild, overlay dismissal and tab selection. [Host tests](designer/library.test.mjs) challenge unknown names and forged overrides. | Verify every variant and interaction channel separately before exposing deeper property editing. |
| Editor controls | [Vue template tests](designer/library.test.mjs) check the page editor and shared Library. [Browser and VS Code checks](designer/library-browser.mjs) write `*-controls.json` from mounted editor controls, outside the rendered app. They exercise the inspector button, Select, nested Escape and focus return. | Check keyboard and screen-reader behavior on other host platforms. |
| Stack editing | [Gesture replay](designer/structure-ide.mjs) checks the drop outline against the target Stack before release and exercises cancellation, insertion, moves, undo and redo in VS Code. [Host tests](designer/structure.test.mjs) check Field slots, order, scopes, invalid drops and conflicts. [Inspector replay](designer/page-browser.mjs) records the Stack and drop outline during a viewport resize in `resize.json`, moves a Field in Layers and through Properties, inserts controls and checks the repeat boundary. | Exercise long scrolling stacks, touch input and repeated items with translated labels. |
| Rebuilt behavior | [Offline consumer](designer/consumer.mjs) compares the navigation, planner, collection, theme, record replacement and reload states on both builds. The embedded digest must match the discovered source. | Extend the source edit scenario to a private authenticated page before claiming server-side authoring support. |
| Host compatibility | [Inspector replay](designer/page-browser.mjs) exercises a legacy response shape, current Button resets and public page previews. | Reopen the actual user session on a current host after saving its draft. No automatic migration of an in-memory session. |
| Instance composition and slots | [Notice replay](designer/notice.mjs) starts blank. It inserts two independent Notices, edits Saved, leaves Changes pending at its default, moves a Badge between bodies, undoes, checks ordered slot IDs, discards a draft and reopens. [Model checks](designer/instances.test.mjs) cover duplicate identity, missing slots, unknown bindings, cycles, locked ancestors and resets. | Drag the same hierarchy across more component boundaries before admitting more slots. Title is a parameter and body holds layers. |
| Responsive sizing and variants | [Notice replay](designer/notice.mjs) measures each alert at 448 → 288 → 448 px with a 12 px gap. It compares preview and offline article PNG bytes, accessibility structure and focus order. [Property replay](designer/matrix.mjs) compiles each mapped choice, measures the rendered control and checks classes, native disabled state or dismissal presence. | The same replay resizes a mixed row and checks equal Fill widths beside a Fixed and a Hug sibling. Exercise RTL and long translated labels. A class cannot establish the intended styling in every theme. |
| Dismissal and ownership | [Dismissal replay](designer/dismiss.mjs) checks localized label geometry, keyboard focus, pointer and callback isolation. [Review tests](designer/persistence.test.mjs) verify instance IDs, palette dependents, owned files and discard isolation. | Compare other framework runtimes. Upstream component edits require a separate contract change and regeneration. |
| Independent application | [Runtime replay](designer/runtime.mjs) loads a fresh dependency installation, verifies the provider label, font, border, color override and the same ID on activation after reload. It exercises a missing entry dependency, same-revision drift, blocked hot reload with a coherent same-revision replacement, a partial save, a broken SFC, repair, a second folder, detach and shutdown. It records commands, errors and screenshots. | Try a real consumer's build configuration and lint policy before claiming general project support. This fixture uses locally packed workspace files. |
| Interrupted saves | [Persistence tests](designer/persistence.test.mjs) terminate a process at prepared, staged, source, code and verified checkpoints. They recover each revision by explicit choice and reject mismatches and a second interruption. | Exercise real filesystem loss or racing writers before extending the single-writer guarantee. |
| Shared target | [Runtime replay](designer/runtime.mjs) selects Published, follows it to Animator, switches targets and returns with the same ID. It rejects a stale revision and checks both files and the caller by digest. | Add a motion track and prove world-space behavior and undo in both tools. Inspection alone cannot establish motion editing. |
| Nested layout, variants and search | [Layout replay](designer/layout.mjs) builds a screen in the editor, drags between cards, reorders, switches layout, searches collapsed rows, exercises state examples and compares saved edges, runtime geometry, frame images and keyboard order with offline output. [Host tests](designer/editor.test.mjs) exercise cycle, lock and invalid-order refusal. | Test screen reader navigation, touch, extreme text lengths and deep trees. App-data interaction wiring is outside this demo. |
| HTML and editor components | [Browser replay](designer/scenario.mjs) inspects the mounted controls, the saved mapping, live tags, accessibility roles, geometry and standalone render. [IDE replay](designer/ide.mjs) changes the heading level and checks the offline role. | Check an embedded host page's landmarks, reading order and heading structure with assistive technology. |
| Clipped selections | [Recovery replay](designer/recovery.mjs) drags the clipped outline from x −274 to 40, checks lock refusal, preview clipping, undo, redo and scaled dragging, then reopens a layer recovered from x −2000. | Exercise touch and pen input and clipping across multiple ancestors. |
| Designer editing | [Browser scenario](designer/scenario.mjs) places text and Button instances, duplicates one, edits a bound color, locks, drags, undoes, redoes, pans, zooms and resizes. Clicking another layer commits the focused draft to its original owner. Five delayed nudges move the description from x 35 to x 40 in the saved source. The 600 × 360 preview and compiled frame must have identical PNG bytes in the test Chromium environment. | Repeat with another engine, DPI and typeface. Test small split editors, keyboard-only placement and screen reader interaction. |
| Local project | [IDE scenario](designer/ide.mjs) with the browser sample changes the heading to “Along the Pacific” and verifies the original action ID in the rebuilt offline app. An unsaved VS Code buffer introduced between review and apply blocks publication and leaves both disk files intact. [Host tests](designer/editor.test.mjs) exercise stale reviews, dirty-buffer guard injection, locks, aliasing, malformed input and history. | Test aliases and independent editor windows. Verify a packaged extension and an independent repository's build, typecheck and lint before claiming general project admission. |
| Schema admission | [schema.mjs](schema.mjs) compiles 2020-12 references to the shared schemas. [adapter.json](adapter.json) names the external interface, parameter mapping, capabilities and source hashes. [banner.json](banner.json) binds a visual definition and its label and paints explicitly. [Projection tests](projection.test.mjs) reject a stale version, changed dependency bytes, unknown capabilities and the unsupported quiet variant. | The mappings target one Vue component. Add a second, structurally different mapping and test both against their actual component contracts before abstracting. |
| Editable page and history | [Document tests](document.test.mjs) replay revision 1 through 15. They check separate instance values, slot custody, restored track order, mixed transaction failure, stale revisions, undo and redo. The final pointer sample is committed as one edit. | Integrate motion-aware reparenting and reference repair in the sequence reducer. The duplicate test uses explicit insert and track operations. |
| Save and recover | [store.mjs](store.mjs) and the document tests exercise local file publication, a prepared journal, confirmation of the exact pending bytes, an intervening external write, and a damaged journal. | Single local writer. Kill a process around each sync and rename on the target filesystem. Add coordinated project persistence before enabling durable multi-file extraction. A digest comparison alone cannot exclude a racing arbitrary writer. |
| Visual authoring | [Visual checks](visual/index.test.mjs) start from empty sources, validate each page and project participant, compare the final page, definitions, tokens and manifest, and restore Banner extraction through revision 20. A redo restores Frame before the separately authored rename. Unmapped slot destinations fail before insertion. | The visual reducer handles the supplied operations in memory. Exercise multi-page transactions and general reference repair before admitting them. |
| Editable tokens | [Handoff check](tokens/handoff.mjs) compares source structure, types and samples. The palette edit moves the red pointer from 0.18 to 0.72, preserves the 240 ms reference, updates composite colors and rejects the malformed neighbors. A collision requires explicit review. | Implement the remaining Format representations, Resolver context and a namespace option. Check exchange through real workspace controls. The current importer handles the fixture subset, with bounded sRGB, units and composite forms. |
| Projected sequence | [Browser probe](browser.mjs) builds the selected first revision twice with a distinguishable later edit. Revision 2 changes the sampled position. Chromium observes offsets 0, 10, 19, 20 and 20 px at ticks 0, 10, 19, 20 and 99. The arrow appears at 20 and the second use begins at 100. With reduced motion Chromium jumps to 20 px at tick zero. A separate 1000 ms Button clip reverses from 40 to 20 to 0 px under the browser test clock. | Repeat interruption on a freeform badge and in a second rendering engine. Track evaluation covers linear translation, opacity and step visibility. The sequence and visual studies are separate documents. The browser probe observes one engine and a scripted clock, without a real-time frame pacing guarantee. |
| Visual output | The same probe renders a nested native Button at x 672 in an 800 px Banner. It measures 128 by 36 px, a 12 px radius, dark fill and white foreground. The clipping probe measures visible overflow on the default frame and hidden overflow on both selected clipped frames. The exact source and binding checks live in [visual/project.mjs](visual/project.mjs). | Qualify font metrics and arbitrary layouts in the separate sequence study. The current mapping supports one horizontal flow recipe. |
| Upstream owner | [Radius probe](upstream/radius.mjs) reads a scratch component token edit twice through FSDS IR and the Vue emitter. The project brand still wins at 8 px. Regenerating the changed default brand's Button design slot twice yields 13 px. A 17 px overlay disappears on discard and reload. The separate saved page build renders a disabled Saved button and a second enabled Continue button. Enter generates a native click on the second instance. | The probe uses emitter and brand generator APIs in isolation. Compare the isolated regeneration with a consuming repository’s own brand build. |
| Editor controls | [Inventory](inventory.mjs) checks named contracts, usage sidecars and Vue sources. Candidates include NavTree, Input, Label, Select, Accordion, Button, Tooltip, Popover, Dialog and Tabs. The named Canvas and Timeline candidates have no matching contract files. | See the Designer browser scenario for mounted controls. Test live selection across independently running applications. Inventory checks names only. |
| Wider handoff | [Scenario crosswalk](../../docs/architecture/design/shared-document-model/handoff-crosswalk.md) describes the broader requirements. | Freeform vector editing, rich media, effects, agent permissions, remote collaboration and additional targets remain outside this schema experiment. Qualify the shared edit API independently before exposing agent edits. |

## Ownership and limitations

The source and runtime contracts are experimental. Run the Node tests and browser probe explicitly. Root Vitest includes the package and showcase suites and does not discover this example's Node tests.

The [page reducer](document.mjs) consumes a header and an initialized document. The [visual reducer](visual/index.mjs) starts from empty sources and consumes coordinated project changes. Each rejects unsupported operations. Neither reducer writes generated component source. Preview samples and measured CSS stay out of both histories.

The compiler consumes trusted local fixtures. Its output destination is selected by the caller. The plan identifies selection and dependencies, while the CLI does not grant write authority from a plan path. The sequence adapter checks hashes for the fixture's selected sources. The visual history relies on the supplied project revisions and identity checks. Neither path packages the toolchain or authenticates external authors.
