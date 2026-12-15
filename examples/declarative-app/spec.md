# Trailbook

**Choose a hike that fits the day.** Compare distance, elevation gain and duration without opening every route. Open one hike for its setting and terrain. Carry the chosen name into a meeting plan, check supplies and revise the trip from review. Day and night palettes can change anywhere in that flow. The sample hikes are fictional.

## Build and try

Use Node 22, a frozen pnpm workspace install, Xcode and macOS 14 or newer. From this directory run the following commands. The browser checks use Playwright Chromium.

```sh
node --test validation.mjs
bash build.sh
node browser.mjs
node live-browser.mjs
```

Open `dist/Trailbook.html` (Vue) or `dist/Trailbook-Svelte.html` directly, or launch `dist/Trailbook.app`. The native build signs locally. For Vue alone build `@fsds/vue` then `@fsds/declarative-vue` with pnpm. For native alone run `bash swift/build.sh`.

## Replace the data

Choose **Open JSON** in any build. Select a UTF-8 file up to 2 MiB containing a record array, an object with `items` and `collection`, or a complete [app.json](app.json). An array keeps the active rules. For example, open the same local app.json in each build and change the first hike’s name, then save it. Change the filter field to `area` and save again. The filter button follows the field.

**Watching** means the app checks the selected file roughly every 800 ms. SwiftUI can also start with `open -n dist/Trailbook.app --args --watch /absolute/path/app.json`. Browsers without a usable file handle display **Loaded** and require reopening the file after edits. Invalid saves keep the previous view until a valid save arrives. The app retains the active route by ID when available, compatible selections, theme and planner entries. **Reset** stops watching and restores the embedded document and its initial query. Rebuild for changes to adapter code or the grammar. Use trusted local documents sized for an in-memory guide.

To change the embedded default, edit `items` or pass an absolute path to a JSON array when building. The same array must be supplied for the browser replay. Omitting the variable builds the authored examples again.

```sh
TRAILBOOK_DATA=/absolute/path/hikes.json bash build.sh
TRAILBOOK_DATA=/absolute/path/hikes.json node browser.mjs
```

```json
[
  {
    "id": "ridge-west",
    "name": "Raven’s Bluff",
    "area": "Alder Valley",
    "level": "Steady",
    "distance": "7 km",
    "gain": "240 m",
    "duration": "2 hours",
    "description": "A winding path through the cedars opens onto a west-facing ridge."
  }
]
```

All fields are required nonempty strings. IDs are unique lowercase letters, digits and hyphens starting with a letter or digit. Labels may repeat. Distances, gain and durations include their units and retain their authored formatting. An empty array keeps the manual planner available. The apps work offline.

## Collection rules

- `collection.filter.field` selects `level` or `area`. The button cycles from the authored `all` label through unique values in input order.
- `collection.sort` lists choices in button order, starting with the default. Each needs a label and a unique field. Use `source` for input order, `name` or `area` for ascending string order, and `distance` for shortest first. Decimal km and mi are compared in kilometres. Unrecognized distances sort last. Ties keep input order.
- `collection.derived` maps names to `"count"` for matching rows, `"total"` for input length, or an object such as `{"distinct":"area"}` to count matching areas or levels. Use the names in text such as `{{shown}} of {{total}}`. The shared query also supplies `facet`, `filter` and `sort`. Keep the bindings and their consumers together when renaming them.

## Authoring boundary

The existing usage nodes supply props, named slots and nested children. The local [compiler](validate.mjs) adds the following capabilities without changing component contracts or the docs renderer.

- The shared header wraps every page. A Stack frame selects a layout such as panel or group. The app-specific panorama draws from the theme using [shared vector artwork](panorama.mjs).
- An array child with `$each` and `empty` expands one row per record or the empty state. The top-level `detail` usage record supplies one reusable destination template. String bindings like `{{id}}` and `{{name}}` resolve once. Record text is never evaluated.
- Button `goto` addresses a page. Optional `set` assigns text inputs by name before navigation. Input and Switch names share one session across the app. Choosing a hike replaces the destination and keeps the meeting time and packing choices. Browser refresh or process exit clears the session.
- The header button uses `action` set to `theme`. All adapters translate the shared theme roles into FSDS tokens and use the same layout dimensions. Day is the initial appearance. SwiftUI uses native inputs and switches, and the web layout wraps at small widths.

[check.mjs](check.mjs) validates the authored document and supplies the same embedded JSON to each build. Vite produces standalone HTML files. SwiftPM links compressed data and a bundled JavaScriptCore program into the executable. Each target runs [the same dispatcher](runtime.mjs) to validate input and project the usage tree in memory. The only executable logic comes from the build. No intermediate page files are emitted.

## Evidence and limits

```sh
export TRAILBOOK_CAPTURE="$(mktemp -d)"
node datasets.mjs
node parity.mjs
```

[Dataset replay](datasets.mjs) rebuilds each target with duplicate labels, distinct IDs, literal template and script text, an empty array and finally the default records. Run it after building the web dependencies. [Browser replay](browser.mjs) checks offline navigation, themes, query controls and planner state. [Live replay](live-browser.mjs) substitutes the picker grant with a browser file handle, edits the file and exercises the single-import fallback. The native smoke check lays out both themes in AppKit and exercises the dispatcher and bindings. A live window replay separately checks native control wiring.

[Parity](parity.mjs) compares the fresh default, sorted, filtered and detail captures in both themes at a logical width of 640. It checks vertical bands of sky, surface and accent colors with a channel tolerance of three and an edge tolerance of eight logical pixels. This targets missing panels, shifted actions and palette drift. It cannot prove glyph, horizontal position, native form geometry or keyboard parity. Page-specific branching in either adapter, stale builds after a data edit, or details selected by display name would falsify the shared-authoring claim.
