# Trailbook

**Choose a hike that fits the day.** Compare distance, elevation gain and duration without opening every route. Open one hike for its setting and terrain. Carry the chosen name into a meeting plan, check supplies and revise the trip from review. Day and night palettes can change anywhere in that flow. The sample hikes are fictional.

## Build and try

Use Node 22, a frozen pnpm workspace install, Xcode and macOS 14 or newer. From this directory run the following commands. The browser checks use Playwright Chromium.

```sh
node --test validation.mjs
bash build.sh
node browser.mjs
```

Open `dist/Trailbook.html` directly or launch `dist/Trailbook.app`. The native build signs locally. For Vue alone build `@fsds/vue` then `@fsds/declarative-vue` with pnpm. For native alone run `bash swift/build.sh`.

## Replace the data

Edit `items` in [app.json](app.json), or pass an absolute path to a JSON array when building. The same array must be supplied for the browser replay. Omitting the variable builds the authored examples again.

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

All fields are required nonempty strings. IDs are unique lowercase letters, digits and hyphens starting with a letter or digit. Labels may repeat. Distances, gain and durations include their units and retain their authored formatting. An empty array keeps the manual planner available. Records are packaged at build time. There is no network service or runtime import. Bundle size and native smoke work grow with the dataset.

## Authoring boundary

The existing usage nodes supply props, named slots and nested children. The local [compiler](validate.mjs) adds the following capabilities without changing component contracts or the docs renderer.

- The shared header wraps every page. A Stack frame selects a layout such as panel or group. The app-specific panorama draws from the theme using [shared vector artwork](panorama.mjs).
- An array child with `$each` and `empty` expands one row per record or the empty state. The top-level `detail` usage record supplies one reusable destination template. String bindings like `{{id}}` and `{{name}}` resolve once. Record text is never evaluated.
- Button `goto` addresses a page. Optional `set` assigns text inputs by name before navigation. Input and Switch names share one session across the app. Choosing a hike replaces the destination and keeps the meeting time and packing choices. Reload or process exit clears the session.
- The header button uses `action` set to `theme`. Both adapters translate the shared theme roles into FSDS tokens and use the same layout dimensions. Day is the initial appearance. SwiftUI uses native inputs and switches, and the web layout wraps at small widths.

Both build entry points call [check.mjs](check.mjs). The compiler validates and expands one in-memory document, including the header, routes, palettes and artwork. Vite embeds its bytes as base64 in a standalone HTML file. SwiftPM links a compressed binary section into the executable. The SHA-256 of the uncompressed compiled document identifies both builds and invalidates the native linker input. Neither target emits editable page source or loads pages from disk.

## Evidence and limits

```sh
export TRAILBOOK_CAPTURE="$(mktemp -d)"
node datasets.mjs
node parity.mjs
```

[Dataset replay](datasets.mjs) builds both targets with duplicate labels and distinct IDs, literal template and script text, an empty array and finally the default records. Run it after building the Vue dependency. It restores the default builds on exit. [Browser replay](browser.mjs) checks the offline artifact against each record, switches themes, verifies destination transfer and edits values across pages. The native smoke check reads the linked document, lays out both themes in AppKit and exercises the button dispatcher and bindings. A live window replay is separate evidence for native control wiring.

[Parity](parity.mjs) compares the fresh default list and detail captures in both themes at a logical width of 640. It checks vertical bands of sky, surface and accent colors with a channel tolerance of three and an edge tolerance of eight logical pixels. This targets missing panels, shifted actions and palette drift. It cannot prove glyph, horizontal position, native form geometry or keyboard parity. Page-specific branching in either adapter, stale builds after a data edit, or details selected by display name would falsify the shared-authoring claim.
