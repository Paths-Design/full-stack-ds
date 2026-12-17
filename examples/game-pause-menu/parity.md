---
doc_id: EXAMPLE-GAME-PAUSE-MENU-PARITY-001
authority: example-spec
status: active
title: Game pause menu parity pass — Orion N5
owner: "@darianrosebrook"
updated: 2026-10-31
governs:
  - examples/game-pause-menu/**
---

# Game pause menu parity pass — Orion N5

The first realization of this app shape produced **three different-looking
interfaces**, not one interface in three substrates. This document is the single
design authority for the parity pass: every engine lane rebuilds its UI to the
same 1280 × 800 grid, the same component geometry, the same colours, the same
copy and the same capture states.

**Authority order**

1. [`fixtures/parity-layout.json`](fixtures/parity-layout.json) — machine-readable
   geometry, colours, type sizes and switch geometry. Lanes parse it; it is not
   re-typed per engine.
2. This document — rendering rules, per-tab composition order, copy formats,
   switch root causes, capture states and the permitted-difference list.
3. [`spec.md`](spec.md) — app semantics and interaction contract (unchanged).

**Bounded parity claim.** For the eight captured states at 1280 × 800 on the
pinned macOS host, GPUI, Unity and Godot agree with each other within the
checker's declared probe, typography, RMSE and image-golden tolerances: header,
tab bar, panel rectangles, rows, cards, controls and switch geometry occupy the
same pixels and use the same colours. Type **rasterisation** and anti-aliasing
may differ, and the Unity body-copy weight residual is absorbed by its declared
ink tolerance; layout and palette are the claim.

This is **not** a full or pixel-identical parity claim. It does not cover a full
state/transition matrix, other DPI/backends/OSes, physical-input behaviour,
accessibility, usability, or source-design composition fidelity. The evidence
matrix and the conditions for a stronger claim are in
[`evidence/parity-matrix.md`](evidence/parity-matrix.md).

## Evidence binding the claim

- [`parity-check.mjs`](parity-check.mjs) requires all eight captures per lane,
  probes every map switch in both map states, measures fixture-directed colour,
  geometry and typography regions, and compares the lane-pair RMSE images.
  Marker-popover probes include every required text part and the shared
  status/action/cancel arrangement.
  Subtitle-preview probes cover the selected background, verbatim preview line
  and language/background metadata in the unobscured settings captures.
- [`evidence/goldens/`](evidence/goldens/) commits 24 lossless-WebP image
  goldens plus a manifest binding them to the authority, resolved token graph
  and Orion brand; `pnpm parity:goldens:check` verifies the manifest, and the
  checker fails when a fresh capture drifts beyond `--golden-rmse`.
- [`fixtures/orion-style-oracle.json`](fixtures/orion-style-oracle.json) and
  [`scripts/game-pause-oracle-audit.mjs`](../../scripts/game-pause-oracle-audit.mjs)
  encode the source-design criteria. The current audit **does not meet the
  composition bands** (90 violations across 24 lane/state observations); the
  palette anchors match, the display typography and industrial composition do
  not. [`evidence/visual-review.md`](evidence/visual-review.md) records the
  review and is awaiting human sign-off.
- [`scripts/game-pause-token-consumption.mjs`](../../scripts/game-pause-token-consumption.mjs)
  fails when a lane stops routing rendering through its token path; the GPUI
  all-role test, Godot all-provenance test and Unity resolved-style/brand-scope
  test are the runtime witnesses.
- [`scripts/game-pause-token-provenance.mjs`](../../scripts/game-pause-token-provenance.mjs)
  fails when an authority colour or type size loses its resolvable token
  provenance.

## Orion restyle pass

A human review of the first parity evidence chose the restyle branch before
accepting a bounded claim. The first restyle pass is authority-driven:

- the tab bar ground is `signal` with a `signalDeep` active tab and
  `boneBright`/`onSignal` labels, creating the reference's orange band;
- the progress dossier ground is `sage` instead of warm `paper`, and the map
  field remains `sage`;
- the shell and footer use `ruleStrong` as the steel field, while panels keep
  the charcoal housing;
- GPUI gained the full-viewport ink/0.78 remap-modal scrim that Unity and Godot
  already painted, which the brighter chrome exposed as a real parity gap.

The source-design oracle audit dropped from 90 composition violations / 0 clean
observations to **36 violations / 6 clean**. Pass 2 adds a 160 px grey ghost
`N5` display layer and turns the header and footer into mint fields (the orange
tab band now sits between them). Pass 3 thickens the panel housings to 2 px
industrial frames (Unity lane class, GPUI panel widget, Godot panel-frame
width). Pass 4 splits the fields: settings panels and the ability-detail panel
use the steel surface, map/progress keep charcoal housings, and the chrome stays
mint/orange. Abilities now meets the oracle bands; settings is grey-heavy,
map/progress are mint-heavy, and the full-screen remap modal is a
documented scrim-dominated exception. See See
[`evidence/visual-review.md`](evidence/visual-review.md) and
[`evidence/oracle-report.json`](evidence/oracle-report.json).

## Global rules

- **Absolute 1280 × 800 layout.** Every region is placed from the JSON rects.
  No responsive reflow, no per-engine flex decisions. Lanes may use their layout
  system, but the computed boxes must match the JSON.
- **Same copy.** Header values, labels, tab names, row text, card names, footer
  hints and capture-state selections come from the shared fixtures and the JSON;
  formatting is fixed:
  - rank line: `PATHFINDER III` / `LV 12 · GLOBAL #95 · TOP 5%`
  - earnings: `34,850 CR` / `1,200 CR PENDING`
  - followers: `52,400` / `+3.2% THIS CYCLE`
  - sector: `ARES BASIN // SECTOR 07` · scale: `SCALE 1:40K`
  - icon row: name + `STATUS · N.N KM` secondary line
- **Colours** come only from the JSON `colors` map (Orion palette). No lane
  invents a hue.
- **Type** is pinned by the JSON `typography` block: the Orion brand face
  **Inter**, two static weights (400 regular / 700 bold), sizes from the `type`
  map, line heights label 1.0 / body 1.2 and **zero tracking everywhere**.
  Uppercase for labels, tabs, panel titles, row labels, chips and buttons;
  sentence case for body copy. The pinned GPUI renderer has no letter-spacing
  channel, so tracking is zero in all three engines rather than a permitted
  divergence. See "Typography parity" below.
- **No shadows, no rounded panels.** `radius: 0` everywhere except the switch
  pill. Panel borders are 1px `rule`.
- **Generated components stay the realization** where the target admits them
  (tabs, switches, popovers, buttons, badges, cards, icons, text, dividers).
  Lane-local USS/theme/QSS-style overrides may force the JSON geometry; each
  override is a ledged row in the lane README. Hand-authored fallbacks remain
  only where the allowlist has no component (map plot, shell bands, drawers,
  sliders, dropdowns, colour picker, modal).
- **Capture states** are exactly `captures` in the JSON. Required four per
  lane: `map`, `progress`, `abilities`, `settings`; extra states:
  `map-popover`, `abilities-hover`, `settings-remap-modal`,
  `settings-subtitle`.
  `hiddenIcons` is the complete capture filter: listed icons are hidden and every
  other icon is visible; an absent or empty list makes every icon visible,
  independently of fixture defaults and prior captures. Ordinary startup uses
  the fixture's `visible` values. Map count copy resolves the fixture's
  `{visible}` and `{total}` placeholders from the live filter.

## Switch parity (the "pinched oval" defect)

Canonical switch geometry (all engines):

| Property | Value |
|---|---|
| Track | 64 × 32 px, corner radius **16 px** (= half height → stadium/pill) |
| Track border | 1 px `ruleStrong` when off; no border when on |
| Track fill | ON `signal` (#EF6A3C); OFF `graphite` (#2E2E29) |
| Thumb | 24 × 24 px circle, radius **12 px**, inset 4 px |
| Thumb fill | ON `onSignal` (#191917); OFF `boneBright` (#F4F1E6) |
| Thumb offset when on | x = 36 px (64 − 24 − 4) |

**Why the three engines rendered three different switch shapes**

- **Unity — true oval.** The package projects the token
  `switch.size.md.track.radius → semantic.shape.control.radius.pill` (9999px)
  verbatim into USS `border-radius`. Unity UI Toolkit's rounded-rectangle
  geometry does not clamp a single huge radius into a stadium on a 64 × 24
  track; it stretches the corner arcs into an elliptical pair, so the track
  paints as an ellipse. The lane never overrode the radius. Fix: lane
  stylesheet sets an explicit `border-radius: 16px` on a 64 × 32 track and
  `12px` on the 24 px thumb (and 36 px checked thumb translation), instead of
  trusting the 9999px token.
- **GPUI — rounded-rectangle thumb inside a pill track.** The generated thumb
  style declares `border-radius: 50%`; the GPUI style substrate maps a literal
  `50%` to a large pixel radius, but the lane overrode
  `switch.design.thumb.shape.radius` / `switch.design.track.shape.radius` to
  `0` for its square custom look. The result is a pill track with a square-ish
  thumb — the "pinched" read, and it differs from both other engines. Fix:
  remove the `0` radius overrides; set track radius 16, thumb 24 with radius
  12, explicit 64 × 32 track, 24 px thumb, 36 px checked translation, and the
  JSON colours through per-instance theme tokens.
- **Godot — default engine switch.** The generated boolean runtime is a Godot
  `CheckButton`; its track and thumb are engine default-theme icons. The lane
  never overrode those icons or the checked colour, so it painted a light
  default pill with no Orion signal fill — a third look. Fix: the lane supplies
  64 × 32 SVG icon overrides for checked/unchecked that draw the JSON pill
  geometry and colours (or an equivalent lane-drawn switch that consumes the
  same geometry; the generated `Switch` remains the admitted component and the
  override is ledgered). The package finding: control-family components expose
  no track/thumb styling channel on this target.
- Common root cause: **the design system's "pill" is a token value (9999px)
  rather than a geometry contract**, and each engine interprets an oversized
  corner radius differently. The parity fix pins the pill as explicit half-height
  radii per lane; the package-level follow-up is a radius-geometry contract or a
  per-engine pill translation.

## Component styling defaults

Pinned so the three engines cannot drift on "reasonable" choices:

- **Panels** — `charcoal` ground, 1 px `rule` border, 40 px header strip with a
  1 px `rule` bottom edge. Panel title: 11 px / 700 / uppercase / `boneBright`
  letter-spaced; panel meta right-aligned 10 px / 600 / `muted`.
- **Rows** — 1 px `rule` separators; primary label 12 px / 700 / uppercase /
  `boneBright`; secondary line 10 px / 400 / `muted`.
- **Cards** (ability cards) — `charcoal` ground, 1 px `rule` border; selected
  card 2 px `signal` outline; rarity chip per the JSON rarity maps; icon area
  40 px; name 12 px / 700; size line `SIZE n` 10 px `muted` with pips in
  `signal`; installed chip `clear` fill with `ink` text.
- **Buttons (primary)** — `signal` fill, `onSignal` text, 13 px / 800 /
  uppercase, square corners; 40 px tall in the drawer, 32 px in popovers.
  Secondary/outline buttons: transparent fill, 1 px `ruleStrong` border,
  `boneBright` text.
- **Status chips** — 10 px / 800 / uppercase, square corners, 22 px tall:
  `ACCESS` = JSON `statusChip.accessBackground` + `accessText`; `LOCKED` =
  transparent fill + 1 px `lockedBorder` + `lockedText`.
- **Rarity chips** — 9 px / 800 / uppercase, 18 px tall, background from JSON
  `rarityColors`, text from `rarityTextColors`.
- **Switches** — exactly the "Switch parity" geometry above; no shadows.
- **Sliders** — 300 × 6 track `graphite`, filled portion `signal`, 16 px
  circular `boneBright` thumb, value 14 px / 700 `boneBright` right-aligned.
- **Dropdowns** — 200 × 30 `graphite` fill, 1 px `ruleStrong` border,
  `boneBright` 12 px text, `muted` chevron. Binding buttons 120 × 28 with the
  same fill/border and 11 px / 700 text.
- **Colour swatches** — 36 × 20 with 1 px `ruleStrong` border; selected swatch
  carries a 2 px `signal` outline.
- **Map markers** — 24 × 24 squares with a 1 px `ink` border, background from
  JSON `markerColors`, 11 px / 800 monogram from `markerMonograms` in `ink`
  (or `boneBright` when the fill is `onSignal`). Nav target: 3 px `signal`
  outline around the marker.
- **Drawer** — `sage` ground with `ink` text: micro-labels 10 px / 700
  letter-spaced `paperMuted`, title 28 px / 800, body 13 px / 400, perks and
  parts 11 px.
- **Header** — stat labels 10 px / 700 letter-spaced `muted`; values 20 px /
  800 `boneBright`; sublines 11 px / 400 `muted`. Wordmark `ORION` 40 px / 800
  `boneBright` + `N5` 40 px / 800 `signal`; mission line 11 px / 600
  letter-spaced `muted`.
- **Tab labels** — left-aligned with a 32 px inset inside each 320 px tab
  (`tabBar.labelAlign` / `tabBar.labelInset`).
- **Footer** — hints 11 px / 400 `muted`; `NAV TARGET` label 10 px / 700
  letter-spaced `muted`; target value 13 px / 700 `signal`.

## Per-tab composition

All coordinates are in `fixtures/parity-layout.json`. Draw order is back to
front; the drawer/popover/modal are overlays on top of their tab content.

### MAP

1. Map panel rect `map.mapPanel` (charcoal, 1 px rule) with a 40 px header
   strip: `ARES BASIN // SECTOR 07` left, `SCALE 1:40K` right.
2. Field rect `map.field` filled `sage`, 60 px grid lines, 12 px corner ticks.
   Markers are 24 px squares (kind colour + monogram) positioned by fixture
   `x`/`y` inside the field; only icons whose visibility switch is on are
   plotted; the nav target carries a 3 px signal outline.
3. Field footer note at `map.fieldNote`.
4. Icon panel rect `map.iconPanel` with title + meta and 8 rows from
   `map.iconRows`: 16 px glyph, 12 px name, 10 px `STATUS · N.N KM`, and a
   canonical switch at `switchX`/`switchY`. Panel note at `map.iconPanelNote`.
5. No commander stat block inside the tab — the header carries rank, earnings
   and followers on every tab.
6. Marker popovers consume `map.popover.content`: relative rectangles and type,
   weight and colour references for title, status, sector/distance metadata,
   body, reward and both actions. The selected icon supplies the title and data;
   the metadata template formats distance to one decimal place. The fixture owns
   the frame, accent and status-badge colours and widths. Ordinary marker
   activation and the pinned capture use the same content composition.

### PROGRESS

1. Roster panel rect `progress.listPanel` with title + meta and 5 rows from
   `progress.rows`: 3 px accent bar, name, tagline, 200 × 6 reputation bar with
   `REPUTATION 68 / 100` label, status chip (`ACCESS` signal fill / `LOCKED`
   alert outline) and `OPEN DOSSIER →`.
2. When a faction is selected, the drawer rect `progress.drawer` (sage ground,
   ink text) overlays the left side of the list and renders: dossier meta +
   `CLOSE`, title, tagline, rule, BRIEF, HISTORY, PERKS bullets, PARTS table
   (PART / COST / RARITY / SIZE) and the `SHOP PARTS` button (disabled with the
   requirement shown when the faction is locked). The list remains visible to
   the right of the drawer.

### ABILITIES

1. Grid panel rect `abilities.gridPanel` with title + meta; 10 cards in
   5 columns × 2 rows from `abilities.cards`. Each card: rarity chip over the
   top edge, 40 px icon, name, `SIZE n` + pips, installed chip; selected card
   gets a 2 px signal outline.
2. Detail panel rect `abilities.detailPanel`: `ABILITY DETAIL` + compatible
   slot count, ability name, rarity/size chips, body copy, three stat blocks
   (HEAT / COOLDOWN / DRAW), rule, `VEHICLE LOADOUT` + vehicle name/chassis and
   a 2 × 3 slot grid from `abilities.slots` (compatible slots 2 px clear
   outline, installed slots show the ability name, empty slots show `EMPTY`).
   Pending-module note at `abilities.pendingNoteY`.
3. Hover state: `abilities.hoverPopover` over the grid with the ability name,
   rarity/size, body and stats.

### SETTINGS

Four panels in a 2 × 2 grid from `settings.panels`, each with a 36 px header:
GENERAL (5 switch rows), CONTROLLER (5 slider rows with value), CONTROLLER
REMAP (6 label + binding-button rows), AUDIO & SUBTITLES (4 sliders, two
language dropdowns, six subtitle-background swatches, live preview strip).
Remap modal at `settings.remapModal` centred with `PRESS ANY KEY OR BUTTON`,
the action name and a cancel affordance.
Settings is fully visible without scrolling at 1280 × 800 in this layout.
The preview strip consumes `settings.preview.content`: the line remains the
fixture's `audio.previewLine`, and the right-aligned metadata template combines
the selected subtitle language and background option label in uppercase.
Both runs use the declared micro type and weight, line-height 1.0, vertical
centering and clipping inside their fixed part rectangles. Foreground contrast
continues to follow the selected background.

## Header, tab bar, footer

Exactly as in the JSON. Header stats are fixed to the fixture values; tab bar
tabs are equal 320 px columns on a signal-orange band, active tab `signalDeep`
with `boneBright` text and idle tabs `onSignal`; footer
shows control hints left and `NAV TARGET` + the fixture-selected target right
(em dash when none).

## Verification

Per lane, after rework:

1. Run the lane's existing build/tests (unchanged semantics, all pass).
2. Capture the required four + four extra states at exactly 1280 × 800 into the
   lane's `evidence/` directory with the same camera/framing as before.
3. Record a `parity` section in the lane README: geometry authority consumed,
   per-region DS vs fallback, switch implementation/root cause, permitted
   differences (font/letter-spacing), evidence.
4. The slice compares the three lanes' captures for all eight states. The
   bounded claim covers the declared probe/tolerance/golden matrix only; the
   coverage matrix records the remaining non-claims.

## Permitted differences

- Glyph anti-aliasing/hinting and sub-pixel rounding of text baselines. Family,
  weights, sizes, tracking and line heights are pinned and matched, so body-copy
  line breaks are expected to match; a line-break difference is a fidelity bug,
  not a permitted difference.
- Rect-edge anti-aliasing. Native focus/hover decorations are not part of the
  captured states; when a capture triggers one it must be dismissed/unchanged.
- Native focus/hover decorations are not part of the captured states; when a
  capture triggers one it must be dismissed/unchanged.

Within the covered states and the declared tolerance/golden matrix, positions,
sizes, colours, copy, component shapes, switch geometry, active states and
overlay states are claimed. Outside that matrix they are not. The source-design
oracle is a separate fidelity question: palette anchors are claimed, the
reference's composition/display-typography/graphic-language criteria are not
met and are recorded as non-claims.

## Corrections pinned after the first parity review round

These were discovered by reviewing the first parity captures of the Unity and
Godot lanes; they are binding for all three lanes:

- **OFF switches**: track `graphite` #2E2E29 with a 1 px `ruleStrong` border and
  a `boneBright` circular thumb. The first parity captures rendered the OFF
  track light (bone) — that is wrong. ON = signal track + `#191917` thumb.
- **Every capture state sets the nav target** (`captures[state].navTarget =
  cache-02`), so the footer shows `SUPPLY CACHE 02` in all four required tabs.
  Right-align the value to x = 1256, baseline y = 770, 13 px / 700 `signal`.
- **Ability cards**: card box is exactly 152 × 240 at firstY = 224 with a 12 px
  row gap (second row starts at 476 and ends at 716, inside the 728 panel
  bottom). Rarity chip is exactly 64 × 18 at card-relative (8, −9), 9 px / 800
  text; no card content may overflow the card box.
- **Progress roster affordance**: use `OPEN →` (not `OPEN DOSSIER →`) at
  x = 1180 so it stays inside the panel's right edge.
- **Settings audio panel sub-layout** (pinned in `settings.*`): 4 audio rows at
  496/28 px, language labels at 612 with dropdowns at 624 (200 × 28), the
  `SUBTITLE BACKGROUND` label at 658 above swatches at 670 (36 × 18, 6 px gap),
  and the preview strip at (664, 694, 576, 26). Nothing may spill past the
  panel bottom (728).
- **Panel meta lines** are shortened in the JSON (`LOOK, AIM, FEEL`,
  `CLICK A BINDING, THEN A KEY`, `MIX, LANGUAGE, SUBTITLES`) so they never clip
  at the panel's right padding.
- **Header**: wordmark `ORION` and `N5` are both 40 px / 700; mission line is
  exactly `MARS EXPEDITION // COMMANDER D3SO` (no colon after EXPEDITION).
- **Typography pins from this slice** (see "Typography parity" below):
  drawer title is the `drawerTitle` type key (28 px / 700); status-chip labels
  are centred 10 px / 700 (no edge tags); the roster dossier affordance is
  10 px / 700 `signal` left-aligned at x = 1180; drawer body copy is 13 px ink
  with the first brief/history line top-aligned (`BriefBodyY`), ability body
  copy is 13 px `bone` top-aligned; footer hints use `white-space: pre` so the
  triple-space separators survive target text processing.
- **Map field** draws 12 px corner ticks at all four corners; grid lines are
  1 px `#141412` at 12% opacity.

Agents must re-merge `game-pause-parity` before their final capture so these
pins are in their lane branch.

## Icon art (pinned after the first parity montage review)

The three lanes were rendering three different icon languages: Unity and Godot
used the admitted `Icon` catalog glyphs while GPUI (which has no Icon
component) drew placeholder squares. Icon surfaces are now pinned to a portable
two-letter code language so the interfaces match:

- **Icon-visibility rows**: a 16 × 16 square, `graphite` fill, 1 px
  `ruleStrong` border, square corners, containing the pinned code from
  `iconArt.rowTile.codes` (Info → `IN`, Placeholder → `PL`, Home → `HO`,
  Minimize → `BL`, TriangleAlert → `AL`, Circle → `CD`, ChevronRight → `CR`,
  User → `US`; explicit table, not a naive first-two rule), 8 px / 700
  `boneBright`, centred.
- **Ability-card art**: a 40 × 40 square with the same fill/border/corners,
  containing the first two alphanumeric characters of the ability name
  uppercased (THREADING → `TH`, OVERCLOCK → `OV`, ION DRILL → `IO`, …),
  12 px / 700 `boneBright`, centred.
  The selected-card outline stays signal.

Generated `Icon` remains the realization anywhere else a target admits it; on
these two parity surfaces the code tile is the shared art. This is an
app-authority decision (see `fixtures/parity-layout.json` `iconArt`), not a
package change.

## Typography parity — the Inter pin

The three lanes use the same Inter faces, weights, sizes, tracking and line
heights. Fonts are vendored at [`fonts/`](fonts/README.md):

| Role | Face | Weight | Notes |
|---|---|---|---|
| Wordmark, values, tabs, labels, titles, chips, buttons | `fonts/inter/Inter-Bold.ttf` | 700 | uppercase copy |
| Body, row secondaries, metadata, hints | `fonts/inter/Inter-Regular.ttf` | 400 | sentence case |

- **Sizes** come from the JSON `type` map. The two extra sizes that are not in
  the map (9 px rarity/installed chips, 28 px drawer title) are pinned in the
  lane sources and are the same numbers in all three lanes.
- **Tracking is zero everywhere.** `type.letterSpacingMicro` and
  `type.letterSpacingTab` are pinned to 0 because the pinned GPUI renderer
  exposes no letter-spacing channel; matching tracking by removing it is
  stricter than documenting a per-engine divergence. Lane code may keep the
  authority read but must not apply a positive tracking offset.
- **Line heights**: labels 1.0, body 1.2 (`typography.lineHeight`). Single-line
  text is vertically centred inside its pinned rect; body copy wraps at the
  pinned panel width.
- **Weight mapping**: GPUI requests `FontWeight(700)` / `400`; Godot selects
  `Inter-Bold.ttf` / `Inter-Regular.ttf` by numeric weight (weight < 600 →
  regular); Unity uses distinct `Font` assets `Inter-Bold` / `Inter-Regular`
  with `FontStyle.Normal` so no synthetic bold is applied. The 600/800 weights
  the first pass used are retired: every role is 400 or 700.
- **No synthetic styling**: no faux bold, no faux italic, no tracking offset,
  no text shadows. Fallbacks are disabled where the engine allows it; Inter
  covers every glyph in the fixture copy.
- **Verification**: `parity-check.mjs` measures bounding boxes and integrated
  foreground coverage in the fixture's text regions, including shared popup
  and subtitle-preview regions. It fails when a
  pairwise bbox delta exceeds ±4 px in x/y or ±6/±5 px in w/h, or when pairwise
  ink coverage differs by more than 25 % (body-copy probes on paper may relax
  to 45 % because rasteriser AA dominates there). For sparse opaque text on a
  uniform background, the measurement infers modal background RGB and projects
  pixels onto its contrast with the declared foreground. The 50 % coverage
  contour defines the box; accepted antialias coverage inside it defines ink.
  `--type-fuzz` bounds orthogonal colour residual as a percentage of each
  pixel's positive projected contrast (30 % by default). A blank crop has no
  box, even when its background
  resembles the foreground. The observed background does not establish the
  intended paint; separate colour probes check that. These measurements compare
  geometry and coverage, without recognizing strings or proving raster equality.
  The progress capture opens the Ares drawer, so its text probes sample visible
  drawer labels and roster header metadata rather than the occluded roster copy.
  The interaction contract specifies shop requirements for locked drawers but
  does not prescribe an unlocked shop caption. The consumers supply different
  optional content at `drawer.shopCaptionY`; the text-probe claim excludes that
  field rather than treating it as identical copy or typography.
- **GPUI stroke weight.** The pinned `gpui_macos` renderer applies additional
  glyph dilation when macOS font smoothing is enabled
  (`glyph_dilation_for_color`). The GPUI lane writes `AppleFontSmoothing = 0`
  into its own application preferences domain before the text system
  initialises. The coverage probes bound resulting density differences; the
  setting leaves the global user preference unchanged.

## Design-token provenance

Every authority colour and type size stores its token provenance:

- `colorTokens` maps each of the 19 `colors` roles to a semantic token plus the
  mode it resolves in (`dark`, `light` or `both`). Eleven roles resolve through
  existing Orion semantic tokens in dark mode; five (`signalDeep`, `bone`,
  `paper`, `paperMuted`, `sage`) use the brand's light-mode values because they
  are light content surfaces inside the dark chrome; three graphic status/
  surface roles (`moss`, `alert`, `clear`) are new Orion brand tokens
  (`semantic.color.surface.moss`, `semantic.color.status.alert`,
  `semantic.color.status.clear`).
- `typeTokens` maps all 21 `type` entries to token values: 11 sizes map to the
  core typography ramp or semantic sizes, the app-specific sizes
  (11 px / 13 px / 28 px / 160 px ghost) are new Orion brand `typography.graphic.size.*`
  tokens, and both tracking entries map to the zero letter-spacing token.
- The gate `node scripts/game-pause-token-provenance.mjs` (pnpm
  `tokens:check:game-pause-authority`) fails on any authority colour/size with
  no provenance, any unknown provenance key, or any value that does not equal
  the resolved token/brand value. The authority no longer owns a parallel
  palette: every literal is checked against `resolved.tokens.json` + the Orion
  brand layer.
- **Runtime loaders.** GPUI embeds `resolved.tokens.json` and
  `orion.tokens.json` at compile time and overwrites its parsed palette and
  type scale from the provenance maps before any view renders. Godot's
  `setup.sh` copies both token files into `res://fixtures/ds-tokens/` and
  `TokenResolver` rewrites the authority's colours/type sizes at load. Unity
  continues to consume the generated `.fsds-brand-orion` scope, which now
  projects every brand-layer variable that resolves to a USS scalar (Orion:
  217 light / 123 dark, up from 93 / 68); the lane's Card token channel uses
  those variables for panel/ability-card surfaces. The shared
  `orion-appearance.json` fixture is retained only for the shared fixture
  corpus' validation tests; it is not a rendering palette for any lane (Godot
  no longer loads it, GPUI keeps it out of the render path).
