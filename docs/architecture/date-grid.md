---
doc_id: ARCH-DATE-GRID-001
authority: architecture
status: active
title: Month date grids
owner: "@darianrosebrook"
updated: 2026-12-25
verified_at_commit: 4081a4fe97c31d561d3b9fbade12c32752d75763
governs:
  - packages/ds-codegen/src/date-grid.ts
  - packages/ds-codegen/src/date/date-grid.ts
  - packages/ds-codegen/src/date/weekday-fit.ts
  - packages/ds-codegen/src/form-submission.ts
  - packages/ds-codegen/src/direction/direction.ts
  - packages/ds-contracts/components/Calendar
  - packages/ds-jetpack-compose/library/src/main/kotlin/com/fullstackds/date/FsdsDateGrid.kt
  - packages/ds-swiftui/Sources/DsSwiftUI/Presence/FsdsDateGrid.swift
caws_specs:
  - CALENDAR-DATE-GRID-01
  - RTL-TABS-ARROW-DIRECTION-01
  - KEYBOARD-DIRECTION-01
  - NPM-ASSEMBLED-RESET-01
  - NATIVE-COMPOSE-DATE-01
---

# Month date grids

A month date grid shows one month as six locale-ordered weeks, lets a user move
between months, and selects a day or a range. The contract declares which
channels and props carry those facts; a runtime core in each target family
derives the grid from them. No emitter computes a date.

## Contract surface

`dateGrid` names the facts a core reads:

| Field | Requirement the IR enforces |
|---|---|
| `valueChannel` | a value channel typed `Date \| Date[]`, optionally `\| null`: the core commits a `Date` in single mode and a `Date[]` in range mode, never `null`, and reads `null` as no selection; its `onValueChange` takes `Date \| Date[]`, so a channel without the null arm passes its setter |
| `monthChannel` | a different value channel typed `Date`: any date inside the visible month |
| `modeProp` | a prop typed by a `"single" \| "range"` union |
| `localeProp` | a string prop declared `translatable: false`, carrying a BCP 47 tag |
| `minProp`, `maxProp` | optional `Date` props bounding the selectable days |
| `disabledProp`, `captionProp` | optional boolean and string props |

With no locale supplied, Calendar uses the runtime locale. On the web, an
invalid tag also falls back to that locale for both date formatting and
the first day of the week. Supply the same explicit locale to the server
and client when their default locales differ.

The dom binds the core through a closed vocabulary. `dateGrid:caption`,
`weekdays`, `weeks`, `previousDisabled`, `nextDisabled` and `multiselectable`
are values;
`dateGrid:previous`, `next` and `select(iter:item)` bind a click and
`dateGrid:keydown` binds a keydown. Only `weeks` and `weekdays` are iterable,
and a week's days iterate as `iter:item.days`, declaring the runtime item
types `DateGridWeek`, `DateGridWeekday` and `DateGridDay`.

The grid follows the ARIA grid pattern (`a11y.apgPattern: "grid"`): each day
is a `td` with `role="gridcell"`, and that gridcell is the control. It is
the roving tab stop, takes focus, carries the full-date `aria-label`,
`aria-selected`, `aria-current` and `aria-disabled`, and selects on click,
Enter or Space. Because focus and the selected state are on one element, a
screen reader reads the state with the focus. The day's number renders in a
presentational `span` inside the cell. The grid binds `aria-multiselectable`
to the mode: `"true"` in range mode, where several cells are selected, and
`"false"` in single mode. WAI-ARIA 1.2's grid role asks a grid that allows
several selected gridcells to declare it. Single mode selects at most one
day: given an array value, such as a range kept after the mode changes, it
selects the first.

Calendar's root is a `role="group"`, not an application region. The grid
alone takes over the arrow keys; an application role around it would also
take screen readers out of browse mode for the caption and the month buttons.
A group still accepts the `aria-label` or `aria-labelledby` its `a11y.labeling`
declares, which a generic `div` does not. The `ariaLabel` and `ariaLabelledby`
props bind them on the group in every web framework, so the name lands on the
group rather than on a framework host element; React Native maps them to
`accessibilityLabel` and `accessibilityLabelledBy`.

`buildDateGridIR` (`packages/ds-codegen/src/date-grid.ts`) refuses a contract
with `DATE_GRID_INVALID` unless:

- exactly one iteration walks a week's days;
- the selection state dimension's a11y attribute maps its two values to
  `"false"` and `"true"`, and the day cell binds that attribute
  (`aria-selected`) to `iter:item.selected`;
- the day cell declares `role="gridcell"` and itself binds `tabindex` to
  `iter:item.tabIndex`, `data-date` to `iter:item.key` and its click to
  `dateGrid:select(iter:item)`, so the tab stop, the focus target and the
  activated element are the gridcell;
- nothing inside the cell is focusable, editable or interactive: no natively
  focusable tag, `tabindex`, `contenteditable` other than `"false"`, event or
  component reference (attribute names compare case-insensitively);
- an ancestor of the cells binds keydown to `dateGrid:keydown`;
- the cells' nearest `role="grid"` ancestor, the grid that owns them, binds
  `aria-multiselectable` to `dateGrid:multiselectable`;
- no `dateGrid:` binding appears without a `dateGrid` declaration.

## The core

`computeDateGrid` is a pure function of the options and one piece of state,
the focused day. The visible month is the month channel's value, else the
selection's month, else today's. Each of the 42 days carries its key
(`yyyy-mm-dd`), its number and full-date label, `selected`, `current` for
today, `disabled` for a day outside the bounds, `outsideMonth`, and
`tabIndex`. Days are local calendar days, so day arithmetic never crosses a
daylight-saving boundary.

Exactly one day is a tab stop: the focused day if it is in the visible month
and enabled, else the first selected day, else today, else the month's first
enabled day. The keyboard moves it:

| Key | Move |
|---|---|
| Arrow Left / Right | one day, mirrored when the key handler element's resolved direction is right-to-left |
| Arrow Up / Down | one week |
| Home / End | the start or end of the locale's week |
| Page Up / Down | one month; with Shift, one year (clamped to the target month's length) |
| Enter, Space | select the focused day (a gridcell has no native activation); the key's default is prevented |

The direction comes from `isRtl` in the shared direction runtime
(`packages/ds-codegen/src/direction/direction.ts`, copied into each package's
primitives beside the date-grid core). Each call reads the DOM key handler
element's live computed CSS direction, covering inherited direction, CSS
overrides and `dir="auto"`. When computed direction is unavailable, it
falls back to valid, case-insensitive `dir` keywords along the ancestor
chain, crossing shadow roots to their hosts and skipping invalid or
automatic values. Non-DOM targets read as left-to-right. A horizontal tab
list reads the same function.

A move is clamped to the bounds. A move or a selection into another month
reports the month through `onMonthChange`, and the nav controls step it. The
binding calls `afterRender` after each render. The first render after the
grid is re-derived decides the move: if the targeted day is the tab stop,
focus moves to its gridcell, found by `data-date` inside the grid. Otherwise the
options refused the move (a controlled month that did not follow), so the tab
stop stays on the day the move started from and focus stays put. Either way
the request expires, so a later render never pulls focus back into the grid.
A selection hands focus over only when the activated day held it, read
through open shadow roots, so a selection never pulls focus into a grid.

In `range` mode a selection pairs a lone start with the new day into a sorted
span and otherwise starts a new range. Locale formatting is described in
[Component message catalogs](localization.md#dates).

## Form submission and reset on the web

On the web, Calendar's `name` identifies submitted dates. The serializer
uses each selected day's local year, month and day in `YYYY-MM-DD` order.
It preserves selection order and repeats the same key for both endpoints
of a complete range. A partial range contributes its start alone. Empty
selections contribute no dates. The local-day and time-zone checks live in
`packages/ds-codegen/src/form-submission.test.ts`.

The grid owns date selection. [Data participation](contract-group-axes.md#axis-7-data-participation)
connects the resulting value to the form. Calendar and OTP both assemble a
value from several interactive elements. They share the reset rule even
though the grid submits dates and the segment editor submits a string.
If a native control already contributes an entry to the same form, adding
another submission path duplicates it. Check the form owner first. A named
input inside a Lit shadow root relies on its host to submit eligible values
to the outer form.

An accepted reset restores the initial uncontrolled selection or keeps the
caller’s controlled value, without calling `onChange`. In React, Vue,
Svelte and Angular a hidden multiple select holds the live entries and the
reset entries separately. The browser applies `defaultSelected` when the
reset succeeds. Lit uses `formResetCallback` and `FormAssociation` to
synchronize the form value through `ElementInternals`. Canceling the reset
preserves the edit.

To test the boundary, move a mounted range between forms. Reset the old
owner and check that the edit survives. Cancel a reset on the current
owner, then allow one. Read `new FormData(form).getAll(name)` immediately
after each `reset()` returns and again after rendering. Check the visible
`aria-selected` days and the callback history too. For a range spanning
three consecutive days in the displayed month, expect two submitted
endpoints and three selected days. Comparing only their counts would
miss a shift of the entire range.

## Per-family bindings

| Family | Core | Binding |
|---|---|---|
| React, React Native | `primitives/date/date-grid.ts` | `useDateGrid`; `afterRender` in an effect. React Native renders each gridcell as a `Pressable` with the `button` role (mobile platforms have no gridcell role) and `selected` and `disabled` state |
| Vue | the same core | `useDateGrid`; `afterRender` in `onMounted` and `onUpdated` |
| Svelte | the same core | `createReactiveDateGrid`; `afterRender` in `$effect` |
| Angular | the same core | `createReactiveDateGrid` signals; `afterRender` in `ngAfterViewChecked`; iterations track by index |
| Lit | the same core | `DateGridController`; `afterRender` in `hostUpdated` |
| SwiftUI | `FsdsDateGrid.swift` | the date-grid surface class; day Buttons with the `.isSelected` trait and today as the accessibility value |
| Jetpack Compose | `FsdsDateGrid.kt` | the date-grid surface class; `selectable` day cells with `Role.Button` and collection row/column semantics |

The web and React Native components take the value channel as one
`value: Date | Date[] | null` prop: `undefined` leaves it uncontrolled and
`null` is a controlled empty selection. Neither native platform has an
idiomatic union, so the native components split it by mode:

| Target | Single mode | Range mode | Month |
|---|---|---|---|
| Jetpack Compose | `value: Date?`, `defaultValue`, `onChange` | `values: List<Date>?`, `defaultValues`, `onValuesChange` | `month: Date?`, `defaultMonth`, `onMonthChange` |
| SwiftUI | `value: Binding<Date?>?`, `defaultValue`, `onChange` | `values: Binding<[Date]>?`, `defaultValues`, `onValuesChange` | `month: Binding<Date?>?`, `defaultMonth`, `onMonthChange` |

On the web targets and Compose, the Calendar weekday row uses localized
short names when they fit. When any short name would wrap or clip, the row
uses locale-native narrow forms at the requested text scale. SwiftUI and
React Native always show the short names. Each column retains its full accessible name,
including when several days share a narrow form. The seven headings stay
visible and aligned with their day columns.

On Compose an omitted `value` defaults to the `FsdsDateGrid.Uncontrolled`
marker, compared by identity, so an explicit `null` is a controlled empty
selection; an omitted `values` or `month` is `null` and uncontrolled, and
`emptyList()` clears a range. On SwiftUI a binding makes the value
controlled, and a binding holding `nil` is an empty selection.

Compose attaches `rememberDateGridFocus` from `DateGridFocus.kt` to the
selectable day cells. One enabled day in the displayed month takes keyboard
focus. The arrow keys move by day or week, with left and right mirrored in
RTL. Home and End use the locale's week boundaries. Page Up and Page Down
move by month, or by year with Shift. Moves respect the date bounds. A move
into another month requests that month. The first committed grid after the
request receives focus on the destination if it is present and enabled.
Otherwise the request expires. Enter and Space request selection on key
down. In controlled mode the owner decides whether to commit each request.

The web core is copied from `packages/ds-codegen/src/date/date-grid.ts` into
each package by generation and drift-gated. The five web packages also receive
`weekday-fit.ts` from the same directory, which measures the weekday row. The native cores are separate
implementations of the same rules over each platform's calendar API. Their
divergences are ledgered in
[Native target admission](native-target-admission.md#ledgered-divergences-compose).

## Evidence

- `packages/ds-codegen/src/direction/direction.test.ts` checks mixed-case
  keywords, invalid attributes, live CSS overrides, shadow ancestry, non-DOM
  fallback and byte-identical runtime copies. `e2e/keyboard-direction.spec.ts`
  checks exact Calendar focus changes across all five web frameworks with
  inherited, automatic and nested direction overrides. Its composed Tabs
  fixtures cover React, Vue, Svelte and Lit, including a shadow-root
  composition; they exclude Angular Tabs.

- `packages/ds-codegen/src/date/date-grid.test.ts` pins derivation, tab-stop
  precedence, every key move with both bounds and RTL, range pairing, focus
  hand-off after a keyboard move and after a focused selection (including
  through a shadow root), a move a controlled month refuses, and the expiry of
  that move's focus.
- `packages/ds-codegen/src/date-grid.test.ts` pins the IR refusals, including
  a focusable control inside the cell (the shape before the grid pattern), an
  editable span inside it, a cell without `role="gridcell"`, a grid without
  `aria-multiselectable` (including inside an enclosing grid that has it), and
  value channels whose type merely names `Date`.
  The core test types a setter without the null arm against `onValueChange`,
  checked by the codegen package's `typecheck`.
- `packages/ds-react/src/primitives/hooks/__tests__/calendar.contract.ts` runs
  one obligation set through the React, Vue, Svelte, Angular and Lit harnesses,
  including the grid pattern's shape, the grid's multiple-selection
  declaration per mode, one selected day in single mode for an array value,
  and Enter and Space selection; React Native has its own Calendar tests.
- `e2e/runtime-rail.spec.ts` drives Calendar in Chromium on all five web
  targets under a fixed clock: one tab stop on today, real arrow, Home, End and
  PageDown keys moving DOM focus onto the gridcell, Enter and Space selection
  with focus and `aria-selected` on that gridcell, no control inside any cell,
  a range selected by two clicks on a grid that declares multiple selection,
  an outside-month click keeping focus on its day, the month buttons, a
  de-DE grid, and days outside `minDate` and `maxDate` (or every day of a
  disabled calendar) marked `aria-disabled`, refusing a pointer click and the
  month buttons, with a key move stopping at the bound.
- `FsdsDateGridTest.kt` and `CalendarSemanticsTest.kt` (Compose, desktop JVM
  `runComposeUiTest`) and `FsdsDateGridTests.swift` pin the native cores and
  Compose's semantics tree, including a controlled `null` clearing the
  selection; `ControllableValueTests.swift` pins a SwiftUI binding holding
  `nil` as an empty value, and a channel that follows the binding and
  callback its view passed last.
- `swift run --package-path packages/ds-swiftui PressProofHarness` hosts the
  generated SwiftUI Calendar in a real macOS app and presses days through
  `AXPress`. It reads back one commit, the bound value and `AXSelected` on the
  pressed day alone; the selected day moving when the parent sets the value;
  the month channel and April's re-derived days; and, in de-DE, Monday-first
  headers, German day names and an uncontrolled selection. Generated SwiftUI
  views hold each controllable channel through `ControllableState` or
  `ControllableSelection`, which re-bind it to the view's current `Binding`
  before every body; a `Binding` held only inside the state object kept the
  value it had at first appearance, so a controlled day never showed as
  selected.
- `pnpm run audit:a11y-realization` checks roving focus, the declared keys,
  `aria-selected` and `aria-current` against the generated web output, and the
  state attributes against SwiftUI and Compose, where today beside a selection
  needs a state value of its own.

## Non-claims

- The grid is Gregorian. Hijri and Persian locales see Gregorian months.
- The Compose keyboard behavior described above does not establish keyboard
  support on SwiftUI or React Native. Compose does not announce today.
- Only the web targets declare multiple selection on the grid. The React
  Native, SwiftUI and Compose emitters do not lower `aria-multiselectable`;
  each day there still exposes its own selected state.
- No screen reader's output has been observed: the pattern puts focus and
  `aria-selected` on one element, and the browser tests read the DOM, not the
  accessibility tree. The SwiftUI accessibility-tree test skips under
  `swift test`, which exposes no accessibility tree for its own window even
  when the runner is trusted. The press-proof harness reads the macOS
  accessibility tree instead, but it needs accessibility access for the
  process that runs it, is not a CI step, and is not iOS evidence.
- `shouldCloseOnSelect` is declared and not lowered on any target: the grid
  owns no dismissal.
- The shared tests read the group's `aria-label` and `aria-labelledby`
  attributes, not a computed accessible name. In Lit the group sits inside the
  shadow root, where an `aria-labelledby` id cannot reach an element in the
  page; only `ariaLabel` names it there.
- A parent that updates a controlled month after the render following a key
  move does not get focus on the moved-to day: that render already refused
  the move.
