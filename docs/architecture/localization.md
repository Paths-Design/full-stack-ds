---
doc_id: ARCH-LOCALIZATION-001
authority: architecture
status: active
title: Component message catalogs
owner: "@darianrosebrook"
updated: 2026-12-28
verified_at_commit: ea911f06f51518b848a5dba28965fb9a3548d58f
governs:
  - packages/ds-contracts/component.contract.schema.json
  - packages/ds-codegen/src/messages.ts
  - packages/ds-codegen/src/result-filter.ts
  - packages/ds-contracts/components/Command/Command.contract.json
  - packages/ds-codegen/src/message-catalog.ts
  - packages/ds-codegen/src/frameworks/native-messages.ts
  - packages/ds-codegen/src/validation/localization.ts
  - packages/ds-codegen/src/date-grid.ts
  - packages/ds-codegen/src/date/date-grid.ts
caws_specs:
  - NPM-CONSUMER-TEXT-01
  - I18N-MESSAGE-CATALOG-01
  - CALENDAR-DATE-GRID-01
---

# Component message catalogs

A component contract declares where each accessible name, caption or template
comes from. A consumer supplies required strings directly, including when it
uses a message provider. For example, PageNavigator accepts a
`pageCountLabel` such as `"{count} صفحة"`. The component supplies the current
count and the caller controls word order. A caller can read the string from
its own catalog and pass it as a prop.

## Contract surface

- A `messages` entry with `sourceProp` names a required string prop. The
  description gives the translator context and `params` declares the named
  substitutions. The contract carries no default for this text.
- A catalog-backed entry uses `defaultMessage` instead. The placeholders in
  that default must match `params`.
- **`message:<key>`** references a message from a DOM attribute, content, or a
  component-instance binding. A parameterized message supplies each param as a
  value-shaped binding: `message:pageCount(count=paged:count)`.
- **`defaultMessage: "<key>"`** on a string prop makes the message the prop's
  default. It excludes a literal `default`.
- **`translatable: false`** marks a string prop that carries data such as
  a BCP 47 locale tag or an icon name. A literal default on this kind of
  prop does not supply user-facing copy.
- **Sequence labels** (`sequence.labels.start/stop/item/position`) name
  messages. The sequence runtime is the only writer of the rotation control's
  text and name; `position` takes `index` and `count`.

Message keys use `<Component>.<key>` and placeholders use `{name}`. A direct
input bypasses lookup even if a provider contains the same key.

The [Command contract](../../packages/ds-contracts/components/Command/Command.contract.json)
requires `label`, `searchLabel`, `placeholder` and `emptyMessage` directly.
Its caller sets `noResults` to display the empty message. The
[web result filter](../../packages/ds-codegen/src/result-filter.ts)
controls which items participate. A value such as a command identifier
can differ from the translated caption. The default comparison lowercases
the value and trimmed query using the runtime locale. For application-specific
matching, supply `filter(value, search)` and return a score of at least one
to include the item. Check keyboard selection with a translated caption
and a distinct identifier. For example, pair `open-settings` with
`فتح الإعدادات`. Searching for the identifier should find the item.
To make the caption searchable, supply a predicate that looks up the
localized caption by value. Keep the stable identifier for activation.
Toggle `noResults` separately while holding the results constant to
check who controls the empty message.

The preview supplies sample options for RadioGroup
and Shuttle and sample steps for Walkthrough. Their library defaults are empty
collections.

### Formatting a numeric value

A formatter receives data directly. In [Progress](../../packages/ds-contracts/components/Progress/Progress.contract.json),
`format:formatValue(prop:value,literal:100)` calls the supplied function
with the current number and the maximum. Make locale part of the function
you pass. Swapping a message catalog alone cannot change this read.

Check a visible value of zero, an absent value and a change of formatter
on the mounted component. Zero reaches the formatter. An absent value
supplies no text. Without a formatter, the [web read](../../packages/ds-codegen/src/formatted-prop.ts)
uses the number's string representation. Inspect the label and the
progressbar's numeric ARIA attributes separately from its visible text.

A bound range has one source for its name, current value and limits.
Forward native attributes before those bindings in adapters that permit
host attributes. A caller spreading an optional `aria-valuenow` with value
`undefined` must leave a determinate bar determinate. Exercise that case
alongside an omitted `value`, a caller-provided description and a localized
label. Inspect the accessible value, visible fraction and motion together.
[The range fixture](../../packages/ds-codegen/src/formatted-prop.test.ts)
checks ownership and attribute order on a renamed contract. Browser
measurements still have to establish the resulting layout and motion.

## Gates

Two checks run inside `pnpm run generate:check`, which builds each contract's
IR and reports an IR failure as that contract's DRIFT issue
(`validation/ir-build.ts`).

`validateMessages` (`packages/ds-codegen/src/messages.ts`) fails the IR build
with `[MESSAGE_INVALID]` when:

- a reference does not parse;
- a key does not resolve;
- a direct source is missing, optional, defaulted or not a string prop;
- default placeholders and declared params disagree, or a param is declared twice;
- a binding supplies different params than the message declares;
- a prop declares both `default` and `defaultMessage`, or puts `defaultMessage`
  on a prop that is not string-typed;
- a sequence label takes the wrong params;
- a declared message is never referenced.

An unparseable `message:` reference would otherwise fall through to a literal
and render its own text. This check refuses it instead.

`validateLocalization` (`packages/ds-codegen/src/validation/localization.ts`)
refuses English, or any letter-bearing literal, on every route text used to
take:

| Code | Route |
|---|---|
| `L10N_LITERAL_TEXT_ATTRIBUTE` | A static `aria-label`, `aria-roledescription`, `aria-valuetext`, `aria-description`, `aria-placeholder`, `title`, `placeholder` or `alt`; a binding on one that renders a literal; or a DOM `properties` binding that renders one. |
| `L10N_LITERAL_CONTENT` | Element content whose expression renders a literal. |
| `L10N_LITERAL_PROP_DEFAULT` | A translatable string prop, nullable or not, with a literal default. |
| `L10N_LITERAL_INSTANCE_ATTRIBUTE` | A static attr, or a binding that renders a literal, on a `componentRef` node that feeds the referenced component's translatable string prop. |

The gate reads each binding with the IR's own parser, so a literal counts
wherever it sits: `literal:` or unprefixed text, a `conditional:` arm, a
`selectionLabel` fallback, or a value-map value or fallback. A binding the
parser rejects is left to the IR build's own error. "Letter" means any
Unicode letter, so `literal:次へ` fails and `literal:×` passes.

## Runtime surface

A direct input supplies the text at render time. The formatter replaces named
parameters and leaves unknown placeholders visible. The caller is responsible
for providing a template containing the intended parameters. An omitted input
is a type error in required-prop APIs. Untyped markup and JavaScript can
bypass type checking.

Catalog-backed entries use the following integrations. A provider can supply
a partial catalog. Missing keys use their contract defaults.

| Family | Consumer supplies | Generated components read |
|---|---|---|
| React, React Native | `<FsdsMessagesProvider messages={catalog}>` (nested providers merge per key) | `useFsdsMessages("<Component>", defaults)` |
| Vue | `<FsdsMessagesProvider :messages>` or `provideFsdsMessages(refOrGetter)` | `useFsdsMessages` (computed) |
| Svelte | `setFsdsMessages(() => catalog)` during a parent's initialisation | `useFsdsMessages(...).current` |
| Angular | `provideFsdsMessages(catalog | signal)` | `injectFsdsMessages` (signal) |
| Lit | `setFsdsMessages(catalog)`, a document-wide registry | `FsdsMessagesController` (re-renders connected elements) |
| SwiftUI | `.fsdsMessages(FsdsMessages(bundle:table:overrides:))`; by default the `FsdsComponents` table in `Bundle.main` | `@Environment(\.fsdsMessages)` → `string(_:default:params:)` |
| Jetpack Compose | `CompositionLocalProvider(LocalFsdsMessages provides FsdsMessages(overrides, resolve))` | `LocalFsdsMessages.current.string(key, default, params)` |

The web and React Native catalog shape is `{ [Component]: { [key]: text } }`
(`FsdsMessageCatalog`). `formatFsdsMessage` fills placeholders, so generated
code never concatenates text and translators control word order. An unknown
placeholder stays visible rather than becoming empty.

SwiftUI and Compose use required strings for the direct text their native
parts render. For catalog-backed entries SwiftUI reads the environment and
Compose reads the composition local. The generated SwiftUI reference table
`packages/ds-swiftui/Localization/FsdsComponents.xcstrings` contains only
catalog-backed entries. The host owns the localized copy in its bundle.

Static native metadata projection retains ordered scalar text around the
consumer body. The host supplies display values such as author names and
formatted counts as well as the templates that use them. This API does not
format numbers, choose plurals or load media.

Figma descriptors carry the message metadata. The Godot and Unity pilots
project supported direct strings and templates from consumer properties.

## Dates

Text derived from a date is formatted, not translated. The `dateGrid` block
of a [month date grid](date-grid.md) names the prop carrying a BCP 47 tag (`localeProp`, Calendar's
`locale`); the IR refuses one that is not a string prop declared
`translatable: false` (`packages/ds-codegen/src/date-grid.ts`). Calendar uses
the runtime locale when the caller omits the tag. The web runtime also
uses that locale for invalid tags. Each family's date-grid core derives
the following values from the locale.

- the caption (month and year), each day's number, and its full date as the
  day control's accessible name;
- the weekday headers, short as visible text and long as the accessible name
  (the web targets and Compose show narrow names when a short name does not fit);
- the first day of the week, which orders the columns;
- the locale's digits, so `ar-EG` shows `١٨`.

| Family | Core | Calendar used for text | First day of the week |
|---|---|---|---|
| React, Vue, Svelte, Angular, Lit, React Native | `primitives/date/date-grid.ts`, a copy of `packages/ds-codegen/src/date/date-grid.ts` | `Intl.DateTimeFormat` in the locale's calendar when its months are the Gregorian months (`th-TH` shows the Buddhist year), else Gregorian (`fa-IR`) | `Intl.Locale` week info; else the CLDR territory table, by the maximized region, or by the tag's own region where the engine has no `Intl.Locale`, so there a language-only tag (`en`, `ar`) takes the Monday default |
| SwiftUI | `FsdsDateGrid.swift` (Foundation) | `DateFormatter` templates, with the same Gregorian-month rule | `Locale.calendar.firstWeekday` |
| Jetpack Compose | `FsdsDateGrid.kt` (`java.time`) | ISO chronology with the locale's `DecimalStyle`, so `th-TH` shows the Gregorian year | `WeekFields.of(locale)`; a language-only tag takes the JVM's region-less, Sunday-first week |

The grid itself is always Gregorian, and days are local calendar days. The
month-navigation controls take `previousMonthLabel` and `nextMonthLabel`.
SwiftUI announces today through the system's localized relative name;
Compose has none on the JVM and does not announce it.

## Evidence

- `e2e/dialog-dismissal.spec.ts` checks supplied localized close names with
  pointer and keyboard activation in the web families. React Native's
  `Dialog.dismissal.test.tsx` checks the supplied name on the rendered host
  control, alongside controlled refusal and uncontrolled close requests.
- `packages/ds-codegen/src/messages.test.ts`: IR message facts, each
  `MESSAGE_INVALID` refusal by exact diagnostic, and the rotation control's
  single text writer. `validation/ir-build.test.ts` pins that the corpus builds
  and that an IR failure becomes a reported issue.
- `packages/ds-codegen/src/validation/localization.test.ts`: the corpus passes;
  each `L10N_*` route fails with its pointer and message, including literals
  nested in conditional arms, `selectionLabel` fallbacks, value maps and DOM
  properties; `translatable: false`, letterless text and non-string instance
  props are admitted.
- `packages/ds-codegen/src/frameworks/native-message-reach.test.ts`: every
  message of an emitted SwiftUI or Compose component has its prop or catalog
  key in the native source, or a recorded rendering gap.
  `native-string-literals.test.ts` pins literal escaping in both emitters.
- `packages/ds-react/src/primitives/hooks/__tests__/messages.contract.ts` runs
  one obligation set against React, Vue, Svelte, Angular and Lit harnesses:
  caller-supplied strings, explicit overrides, partial catalogs resolved by
  the caller, scoped keys, live rotation text and page-count interpolation.
  React Native checks the rendered host labels and text in
  `packages/ds-react-native/src/components/Carousel/__tests__/messages.test.tsx`.
- `packages/ds-swiftui/Tests/DsSwiftUITests/FsdsMessagesTests.swift` and
  `packages/ds-jetpack-compose/library/src/test/kotlin/com/fullstackds/messages/FsdsMessagesTest.kt`:
  table, override and default precedence, plus reordered placeholders.
- `packages/ds-codegen/src/date/date-grid.test.ts`: en-US, de-DE, ar-EG,
  fa-IR and th-TH captions, labels, digits and week starts, the CLDR
  fallback and the engine without `Intl.Locale`.
  `packages/ds-jetpack-compose/library/src/test/kotlin/com/fullstackds/date/FsdsDateGridTest.kt`
  and `packages/ds-swiftui/Tests/DsSwiftUITests/FsdsDateGridTests.swift` pin
  the native cores. The runtime rail (`e2e/runtime-rail.spec.ts`) renders a
  de-DE Calendar in a browser on all five web targets.

## Non-claims

- No plural or ICU selection. A message is one template with named
  placeholders.
- PageNavigator renders the page field followed by the `pageCountLabel`
  template. A language that needs words before
  the field, or the field inside one phrase, cannot reorder across it.
- Lit's catalog is document-wide, not tree-scoped.
- SwiftUI environment wiring is proven by compilation, emitted-source
  assertions and the `FsdsMessages` unit tests. The accessibility-tree test
  (`testWalkthroughControlsUseDirectLabels`) skips when the host
  does not trust the test runner for accessibility. Compose composition reads
  are proven by compilation, source assertions and the class unit tests; the
  Compose UI tests check Calendar navigation, Shuttle actions and Walkthrough
  button roles on the desktop JVM.
- The reference `.xcstrings` is not consumed by the package's own bundle and is
  not compiled by an Xcode app build in CI.
- Compose still announces English `stateDescription` text ("expanded",
  "collapsed", "selected", "not selected") where it lacks platform semantics.
  Replacing it with `selected =` and expand/collapse semantics belongs to the
  native accessibility semantics slice, and `audit:a11y-realization` counts
  those facts as unrealized.
- SwiftUI and Compose leave some messages unrendered: the native realization
  has no such part (Toast's dismiss button on both targets, Sheet's close
  button on Compose), or renders
  the element without the contract's accessible name
  (OTP fields, Command search, group and region labels). The Compose
  Walkthrough emits no skip control. `native-message-reach.test.ts` ledgers
  messages whose prop or key never appears in the native source. It does not
  catch a declared but unused parameter, such as Walkthrough's skip text. Required props without a message binding,
  including Command search and Breadcrumbs navigation, are outside that check.
- React Native has no role-description equivalent; `roleDescription`
  messages are not rendered there.
- Unity and GPUI have no runtime message catalog. Unity's bounded
  `ProjectedText` lowering substitutes one declared prop or prop-path parameter
  into the supplied template. GPUI records message catalogs as omitted
  in generic anatomy receipts. Allowlisted contracts may declare messages;
  these projections do not establish runtime translation support.
- Number formatting and right-to-left layout are separate concerns. Date
  formatting covers the date grid only; no other component formats a date.
- Non-Gregorian grids (a Hijri or Persian month layout) are not built: those
  locales see Gregorian months.
- React Native's dates are proven under Node's full ICU. Device engines
  (Hermes) were not exercised; the week-start fallback for an engine without
  `Intl.Locale` is unit-tested by removing it. That fallback cannot maximize a
  language-only tag, so `en` starts on Monday there and on Sunday under ICU;
  a regional tag (`en-US`) agrees on both.
