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

## File routes

[app.json](app.json) contains the shared shell, tokens, collection rules and offline seed records. [routes.mjs](routes.mjs) walks `pages/` at publication or packaging. Each file contains the familiar `name`, `description` and `tree`. The stable name connects offline navigation and server links. Move a file without changing its name to change its URL.

| File | URL | Resource |
|---|---|---|
| `pages/index.json` | `/` | `hikes.list` |
| `pages/hikes/[id].json` | `/hikes/fern` | `hikes.get` |
| `pages/trips/index.json` | `/trips` | `trips.list` for the signed-in user |
| `pages/hikes/[parent]/trips/[id].json` | `/hikes/fern/trips/new` or a saved ID | `trips.get` and owner save |
| `pages/hikes/[parent]/trips/[plan]/items/index.json` | `/hikes/fern/trips/<plan>/items` | `items.list` under one owned record |
| `pages/hikes/[parent]/trips/[plan]/items/[id].json` | `/hikes/fern/trips/<plan>/items/new` or a saved ID | `items.get` and owner save |
| `pages/route.json` | `/route` | Selected record if supplied |
| `pages/pack.json` | `/pack` | Selected record if supplied |
| `pages/review.json` | `/review` | Selected record if supplied |

To author a page, add a JSON file under a lowercase slug directory, give it a unique name and connect it with a Button `goto`. Keep the offline navigation graph reachable from `start`. A directory's `index.json` occupies its directory path. A final bracketed filename such as `[route].json` binds a record ID. Multiple detail templates can use the primary collection's `.get` operation. Each accepts one final ID parameter. Nested owner records use named ancestor parameters and a final `[id]`. Parameters take one segment each, static paths have precedence and there is no catch-all. Duplicate paths, linked files and collisions with seed record IDs fail publication. The router never opens a file named by an HTTP request.

Give each primary detail a distinct name prefix followed by `{{id}}`. Prefixes may not contain one another as a leading substring. The [router](routes.mjs) resolves the prefix back to its file path. For example, a Button inside `$each` with `"goto": "guides-notes-{{id}}"` can point at `pages/guides/notes/[id].json` with that name. The [compiler](validate.mjs) expands every template against the same filtered rows. The serialized source keeps a single template in `detail` for a single route and uses an array there for multiple routes. Server navigation carries only the selected record ID, so a single assignment Button across these templates owns the initial form values.

## Related detail templates in offline Vue

A related page uses `operation` for the child resource and `parentPage` for its containing detail template. [Designer](../designer-animator/README.md#follow-a-trip-to-a-packing-item) derives the path from that parent file and the resource's `parentParam`. For example, `pages/hikes/[parent]/journeys/[plan]/gear/[id].json` binds a packing item by hike, trip and item ID. The account routes keep their own names and write operations. Related templates require the Vue build. Server and portable publication reject this extension.

On the parent, a repeat with `destination`, `$each` and `empty` selects children of the current record. Its Button names the destination in `goto` and binds every route key in `params`. On the return Button, the immediate parent's route ID comes from the child’s parent parameter. The remaining ancestor keys pass through. [The resolver](related.mjs) compares the complete ordered tuple before expansion. A filter that hides a hike also hides its descendant pages.

[resources.json](resources.json) declares the resource graph and a separate `examples` map of fictional public rows. A row includes each ancestor parameter, its local `id` and the resource’s typed fields. Publication checks parent membership, rejects duplicate identities within one path and projects boolean display labels. Empty or absent example lists produce the authored empty branch. Never paste private rows here. The Vue bundle contains the projected rows of the referenced resources. It has no account session and performs no database reads.

## Share an account across clients

After building the apps, run these commands in this directory.

```sh
node server/build.mjs
node server/demo.mjs
```

Open the printed /session URLs in separate browser profiles. Enter the terminal code in each. Choose Explore hikes, open a hike and select Schedule a trip. Enter an ISO date and a meeting point, then save. The other profile's My trips page updates in place. For SwiftUI, use a second terminal in this directory.

```sh
TRAILBOOK_SESSION='<printed code>' dist/Trailbook.app/Contents/MacOS/Trailbook --server http://127.0.0.1:4173/trips
```

[resources.json](resources.json) declares the account label and home, parent relationship, edit destination, owner rule, field types, defaults and text limits. The list repeats a tree with named route parameters. The editor uses Field names and a Button with `action: "save"`. The server derives owner and parent, validates a complete field set, compares the page version and returns the saved location. Private pages poll roughly once a second. A stale save opens a confirmation dialog. Close it to keep the draft or choose Load saved version to discard it. Offline builds exclude private routes.

Open a saved trip and choose Packing list. Add an item, change its switch, save and open it in another client. The resource's `parentParam` names the segment containing its immediate parent. The router checks the chain against registered resources. Each list scopes its query to the URL's ancestors. The server fetches the primary record through the authorized API and checks owner, family and parent at every stored level. Reads require `owner`. Set `permissions.create` or `permissions.update` to `deny` to disallow that operation. A field's optional boolean `labels` describe its list presentation.

## Supabase Auth with independent servers

Use the compiled clients, a trusted loopback host and a Supabase project with email/password sign-in enabled. Set `TRAILBOOK_PROJECT` in each terminal. Provide the project's public key through `TRAILBOOK_PUBLIC_KEY` or a local `~/.config/trailbook/<project-ref>.public` file. The Auth runtime has no need for a database password or admin key.

[The policy compiler](server/policies.mjs) consumes the same resources and primary fixture IDs as the server. Operators can install or update its output through the Supabase CLI. Review the generated SQL and select the project before applying. Use a scratch directory for CLI link metadata.

```sh
export TRAILBOOK_PROJECT='<project ref>'
scratch="$(mktemp -d)"
node server/policies.mjs > "$scratch/policies.sql"
(cd "$scratch" && supabase db query --linked --project-ref "$TRAILBOOK_PROJECT" --file policies.sql)
```

The installation owns `trailbook_auth.records`, the authored policies and constraints, and two public security-invoker functions, `trailbook_snapshot` and `trailbook_save`. The owner comes from `auth.uid()`. RLS filters reads and writes by owner and allowed resource family. Column grants protect identity and parent links. A composite foreign key ties each child to its parent's family and owner. JSON field constraints and the primary ID allowlist apply in Postgres. Policy changes require redeployment. A contract digest mismatch fails closed. Apply data migrations separately when changing existing record shapes. The isolated local demo schema and identities remain separate.

Start these commands in separate terminals, then open each printed session URL and sign in with the same Supabase account.

```sh
node server/auth.mjs vue 4173
node server/auth.mjs svelte 4174
```

To launch the compiled macOS client in zsh, use a third terminal with the same project configuration. The prompt hides the password.

```sh
read "email?Email: "
read -rs "password?Password: "
printf '%s\n' "$email" "$password" | node server/auth.mjs native 4173
unset password
```

Each server keeps its own port-specific directory of private session files. Browsers and SwiftUI use random local handles. The access token stays on the server. Sign out to remove a local session. Access tokens expire and require a fresh login. No refresh token is stored. Use only trusted services on the loopback host since browser cookies are shared across ports. The native launcher uses the same local configuration as the target server.

Each authenticated request obtains a fresh RLS-filtered account snapshot. Private pages poll while open. A write takes an account-scoped transaction lock and compares the snapshot stamp and row revision. This is a small-data experiment. Reads fetch all records visible to the account. Server-side template resolution still verifies the complete URL ancestry and the service's primary API authorization.

### Live verification

`node server/auth-fixtures.mjs` requires a dedicated operator environment with `TRAILBOOK_ADMIN_ENV` pointing to a local environment file containing `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. It creates two temporary confirmed users, passes only their disposable login details to the scenario over stdin, and deletes the marked users and their test records on completion. Use ports 24830 and 24831. Set `TRAILBOOK_PROBE_POLICIES=1` with a logged-in CLI to test a restrictive policy change inside a rolled-back transaction. The CLI executable can be selected with `SUPABASE_CLI`. Keep the operator file and generated captures out of the checkout.

## Persist a local account in Supabase

Use a trusted local machine and a Supabase CLI login with database access. The CLI must support `db query --linked --project-ref` and JSON output. Set `SUPABASE_CLI` to the executable's absolute path if it is outside PATH. Keep project selection and credentials outside the repository. The default demo without `TRAILBOOK_PROJECT` uses volatile storage.

```sh
export TRAILBOOK_PROJECT='<project ref>'
# Only for an empty installation. Run from a private scratch directory.
supabase db query --linked --project-ref "$TRAILBOOK_PROJECT" --file /absolute/path/to/server/store.sql
```

[store.sql](server/store.sql) installs a private schema and fails if that schema already exists. Start an installed instance from this example's directory.

```sh
node server/demo.mjs
```

Read the code in the private profile path printed by the server. The code grants access to this local account. Keep the profile to retain identity across restarts. Signing out clears the browser cookie, which is shared across ports on the loopback host. Use only trusted local services. For SwiftUI, set the same project ref in another terminal and run the following from the example directory.

```sh
TRAILBOOK_SESSION="$(node --input-type=module -e 'import { profile } from "./server/store.mjs"; process.stdout.write(profile(process.env.TRAILBOOK_PROJECT).code)')" dist/Trailbook.app/Contents/MacOS/Trailbook --server http://127.0.0.1:4173/trips
```

The server loads one account at startup. Both web targets and the native client use that process. A save compares the account generation and writes one record in the same SQL statement. Conflicting processes refresh on a rejected save. Idle processes do not subscribe to external writes. The database ties nested records to a parent with the same owner. The service enforces JSON permissions. The CLI runs with operator privileges and must remain server-side. This setup is for local development with fictional data.

With the compiled targets and an installed database, `node server/restart.mjs` creates a sample trip and packing item in the selected profile. It restarts the process on the same ports, checks the two browser sessions and SwiftUI, attempts a stale write and reads the database after shutdown.

## Run the loopback server

After the build above, use separate terminals for the servers.

```sh
node server/build.mjs
node server/http.mjs vue 4173
node server/http.mjs svelte 4174
```

Open `http://127.0.0.1:4173/hikes/mirror?filter=Easy` or launch the native client with `open -n dist/Trailbook.app --args --server http://127.0.0.1:4173/hikes/mirror`. The detail is independent of list membership. Send SIGHUP to the server process to publish edited files. SIGUSR2 switches between the active and previous in-memory versions. Each process owns its release history. Active pages refresh on navigation or reload.

The [resolver](server/resolve.mjs) binds a page against registered operations. The [fixture API](server/resources.mjs) filters permitted records before computing aggregates and slicing a page. It scans the in-memory fixture. Production identity, a persistent database and a publication service are outside this loopback example. The CLI uses public fictional data. Embedders supply trusted `identify` and `authorize` functions. The client cannot choose an upstream URL.

A single Button in the dynamic template may assign text fields with `set`. Following it carries the selected ID. The resolver fetches the authorized record again and derives initial values from those assignments. Other assignment locations fail publication. The offline planner stays tab-local. Server accounts use separate forms and operations.

[Composition admission](composition.mjs) checks authored component references, props, variants, slots and target availability against the repository contracts. The server build packages the projection in `dist/composition.json`. Each client still needs an adapter for a new interaction channel. The portable validator checks resolved values before native display.

The editor uses the default [Dialog example](../../packages/ds-contracts/components/Dialog/Dialog.usage.jsonl) with copy and the reload action from `resources.json`. The same file declares the success Toast and each list’s optional Progress field, label and insertion position. Progress counts only visible rows. The optional `layout.body` and `layout.caption` dimensions travel together.

HTML uses links for navigation and a generated Button for saving. Private editors carry inert feedback data. Web clients import the feedback module on demand. The server renders page and sheet children separately. A Field keeps its label and control together. Private editors activate their fields on load. On local planner forms, pointer, focus or key interaction hydrates the region. Enabled tab storage carries drafts between planner pages for the same caller, selected ID and publication. Browsing and list controls work with scripts disabled. [The Dialog probe](server/dialog-probe.mjs) exercises generated framework components separately from the portable node vocabulary.

Native requests use `Accept: application/json` and `X-Trail-Schema: 1`. The response contains one resolved page, links, appearance and publication digest. [Validation](validate.mjs) checks the schema, markup vocabulary, local links and regenerated artwork before native installation. Use a trusted loopback server. The digest identifies the published definition and fixture, not external API response freshness.

```sh
export TRAILBOOK_CAPTURE="$(mktemp -d)"
node --test validation.mjs server/*.test.mjs
node server/dialog-probe.mjs
node server/browser.mjs
node server/sync-browser.mjs
node server/journey.mjs
node server/substitution.mjs
node parity.mjs --server
```

## Replace the offline data

Choose **Open JSON** in any build. Select a UTF-8 file up to 2 MiB containing a record array, an object with `items` and `collection`, the shared [app.json](app.json) shell, or an assembled document containing pages and detail. An array keeps the active rules. For example, open the same local app.json in each build and change the first hike’s name, then save it. Change the filter field to `area` and save again. The filter button follows the field.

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
