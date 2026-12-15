# Trailbook

Can the same usage trees drive an offline Vue app and a macOS SwiftUI executable? Plan a day hike, enter a destination and meeting time, mark packed items and review them together. Change a value on review and navigate back. It must follow the field across pages until reload or process exit.

## Build and inspect

From a frozen pnpm workspace install, run these commands in this directory with Node 22, Xcode and macOS 14 or newer. The browser check requires Playwright Chromium.

```sh
node --test validation.mjs
bash build.sh
node browser.mjs
```

Open `dist/Trailbook.html` directly or launch `dist/Trailbook.app`. For web alone build `@fsds/vue` then `@fsds/declarative-vue` with pnpm. For native alone run `bash swift/build.sh`. The native build signs locally and runs the executable's smoke check. Set `TRAILBOOK_CAPTURE` to an existing directory to save offscreen PNGs during that check.

## Authoring boundary

Edit [app.json](app.json). The app envelope supplies a window title, a starting page name and a list of usage records. Each record keeps the docs format of name, description and tree. Description is metadata. Only the tree supplies page content. A single FSDS reference wraps props and optional named slots. Stack is the rendered primitive here. Each adapter maps the same references to public package exports.

The first missing instruction is what a button does. A button body adds `goto` alongside props to select a page by name. State adds a convention without new syntax. Input and Switch use their existing name props as session keys. Repeating a field with the same name reuses its value. Renaming just one occurrence makes it independent. Matching Field and control names, unambiguous defaults, reachable pages and the portable subset of props are enforced by [validate.mjs](validate.mjs). This local grammar does not change component contracts or the docs renderer.

The adapters interpret embedded trees at runtime. Vite bundles the validated document, styles and runtime into one HTML file. SwiftPM links the document bytes into the executable. Its digest identifies the linker input to invalidate incremental builds. Neither build emits page source or reads page files at runtime. The app shell controls outer presentation. Component appearance and layout can differ by target.

## Falsifiers and evidence

- An adapter branching on a specific page, label or field to implement a workflow would move authorship out of JSON.
- A stale artifact after editing the document would break the build contract. Change only the title and rebuild. The browser check compares the live title and source digest. The native check hashes the embedded bytes and prints the decoded title. Both digests must equal `shasum -a 256 app.json`.
- The browser check runs offline, follows the buttons, edits values in both directions and checks reload. The native check lays out every tree in AppKit and exercises destinations and bindings directly. It cannot establish pointer, focus or keyboard behavior in a running window.
- The rejection tests mutate the real document. The accepted vocabulary is deliberately small. Lists driven by data, validation workflows, persistence, arbitrary actions and full docs grammar compatibility remain outside this experiment.
