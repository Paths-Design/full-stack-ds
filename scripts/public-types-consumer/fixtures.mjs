const postcardWebImports = `
import type { PostcardProps as RProps, PostcardStats as RStats, PostcardStatValue as RValue } from "@fsds/react";
import type { PostcardProps as VProps, PostcardStats as VStats, PostcardStatValue as VValue } from "@fsds/vue";
import type { PostcardProps as SProps, PostcardStats as SStats, PostcardStatValue as SValue } from "@fsds/svelte";
import type { PostcardComponent as AComponent, PostcardStats as AStats, PostcardStatValue as AValue } from "@fsds/angular";
import type { PostcardElement as LComponent, PostcardStats as LStats, PostcardStatValue as LValue } from "@fsds/lit";
type AProps = Pick<AComponent, "postId" | "author" | "timestamp" | "stats" | "postLabel" | "likesLabel" | "repliesLabel" | "repostsLabel">;
type LProps = Pick<LComponent, "postId" | "author" | "timestamp" | "stats" | "postLabel" | "likesLabel" | "repliesLabel" | "repostsLabel">;
`;
const postcardBase = `const base = { postId: "packed", postLabel: "投稿 {name}", likesLabel: "{count} إعجاب", repliesLabel: "{count} رد", repostsLabel: "再共有 {count}", author: { name: "ليلى 山田", handle: "@layla", avatar: "avatar.png" }, timestamp: "2026-11-01" };`;
const postcardNativeImports = `import type { PostcardProps, PostcardStats, PostcardStatValue } from "@fsds/react-native";`;

const blockquoteWebImports = `
import type { BlockquoteProps as R } from "@fsds/react";
import type { BlockquoteProps as V } from "@fsds/vue";
import type { BlockquoteProps as S } from "@fsds/svelte";
import type { BlockquoteComponent } from "@fsds/angular";
import type { BlockquoteElement } from "@fsds/lit";
type A = Pick<BlockquoteComponent, "cite">;
type L = Pick<BlockquoteElement, "cite">;
`;

const breadcrumbsWebImports = `
import type { BreadcrumbsProps as R } from "@fsds/react";
import type { BreadcrumbsProps as V } from "@fsds/vue";
import type { BreadcrumbsProps as S } from "@fsds/svelte";
import type { BreadcrumbsComponent } from "@fsds/angular";
import type { BreadcrumbsElement } from "@fsds/lit";
type A = Pick<BreadcrumbsComponent, "separator" | "ariaLabel">;
type L = Pick<BreadcrumbsElement, "separator" | "ariaLabel">;
`;

const selectImports = `
import type { SelectProps as R } from "@fsds/react";
import type { SelectProps as V } from "@fsds/vue";
import type { SelectProps as S } from "@fsds/svelte";
`;

function dismissalCases(framework, suffix = "Props") {
  return ["Alert", "AlertNotice", "Chip"].map(component => ({
    name: `${framework}-${component}-required-dismiss-label`,
    source: `
import type { ${component}${suffix} as Public } from "@fsds/${framework}";
type Props = ${suffix === "Props" ? "Public" : 'Pick<Public, "dismissible" | "dismissLabel">'};
const localized: Props = { dismissible: true, dismissLabel: "إغلاق" };
// @ts-expect-error A catalog cannot replace the direct label.
const missing: Props = { dismissible: true };
// @ts-expect-error A required property cannot admit undefined either.
const cleared: Props = { dismissible: true, dismissLabel: undefined };
void [localized, missing, cleared];`,
  }));
}

function navListCase(framework, suffix = "Props") {
  return {
    name: framework + "-nav-list-orientation",
    source: `
import type { NavList${suffix} as Public, NavListOrientation } from "@fsds/${framework}";
const horizontal: NavListOrientation = "horizontal";
const vertical: Public["orientation"] = "vertical";
const localized: Public["ariaLabel"] = "التنقل";
// @ts-expect-error Only the declared orientations can be supplied.
const invalid: Public["orientation"] = "diagonal";
// @ts-expect-error The exported union must agree with the component input.
const unknown: NavListOrientation = "diagonal";
void [horizontal, vertical, localized, invalid, unknown];`,
  };
}

export const webCases = [
  {
    name: "react-native-host-attributes",
    source: `
import type { ListProps, SelectTriggerProps, CodeSnippetProps } from "@fsds/react";
const ordered: ListProps = { as: "ol", start: 5, reversed: true, type: "A", lang: "ar", dir: "rtl" };
const unordered: ListProps = { as: "ul", title: "Items" };
const description: ListProps = { as: "dl", lang: "ja" };
const trigger: SelectTriggerProps = { type: "button", disabled: true, name: "choice" };
const code: CodeSnippetProps = { text: "const x = 1", as: "kbd", lang: "en", dir: "ltr", title: "Example" };
// @ts-expect-error Ordered-list start is numeric.
const badStart: ListProps = { as: "ol", start: "five" };
// @ts-expect-error Ordered-list reversal is Boolean.
const badReverse: ListProps = { as: "ol", reversed: "yes" };
// @ts-expect-error Ordered-list marker type is an HTML enum.
const badMarker: ListProps = { as: "ol", type: "random" };
// @ts-expect-error Native ordered-list attributes require the ordered host.
const wrongHost: ListProps = { as: "ul", start: 5 };
// @ts-expect-error Omitting the host selects the default unordered list.
const defaultHost: ListProps = { start: 5 };
// @ts-expect-error Native button type is an HTML enum.
const badButton: SelectTriggerProps = { type: "link" };
// @ts-expect-error Native disabled is Boolean.
const badDisabled: SelectTriggerProps = { disabled: "yes" };
// @ts-expect-error Language metadata is a string.
const badLanguage: CodeSnippetProps = { text: "x", lang: 42 };
// @ts-expect-error React requires a string for the native direction attribute.
const badDirection: CodeSnippetProps = { text: "x", dir: false };
// @ts-expect-error Native attributes cannot replace required component content.
const missingText: CodeSnippetProps = { lang: "en" };
void [ordered, unordered, description, trigger, code, badStart, badReverse, badMarker, wrongHost, defaultHost, badButton, badDisabled, badLanguage, badDirection, missingText];`,
  },
  ...[["react"], ["vue"], ["svelte"], ["angular", "Component"], ["lit", "Element"]].flatMap(
    ([framework, suffix]) => [...dismissalCases(framework, suffix), navListCase(framework, suffix)],
  ),
  ...["react", "vue", "svelte"].map(framework => ({
    name: framework + "-required-consumer-text",
    source: `
import type { DialogProps, PostcardProps, CommandProps, CarouselProps } from "@fsds/${framework}";
type Requires<T, K extends keyof T> = {} extends Pick<T, K> ? false : true;
const dialog: Requires<DialogProps, "closeLabel"> = true;
const command: Requires<CommandProps, "searchLabel"> = true;
const slides: Requires<CarouselProps, "slidePositionLabel"> = true;
const post: Requires<PostcardProps, "likesLabel"> = true;
// @ts-expect-error A catalog cannot substitute for the direct template.
const untranslated: PostcardProps = { postId: "abc", author: { name: "A", handle: "@a", avatar: "" }, timestamp: "2026-11-01", stats: { likes: 1, replies: 2, reposts: 0 }, postLabel: "{name}", repliesLabel: "{count}", repostsLabel: "{count}" };`,
  })),
  {
    name: "framework-content-inputs",
    source: `
import type { ChipProps as VueChip } from "@fsds/vue";
import type { ChipProps as SvelteChip } from "@fsds/svelte";
import type { ChipElement } from "@fsds/lit";
import type { ChipComponent } from "@fsds/angular";
declare const vueIcon: import("vue").VNode;
declare const snippet: import("svelte").Snippet;
declare const template: import("@angular/core").TemplateRef<unknown>;
declare const litIcon: import("lit").TemplateResult;
declare const directive: ReturnType<typeof import("lit/directives/until.js").until>;
declare const html: typeof import("lit").html;
const nested: ChipElement["icon"] = [[html\`\${directive}\`], [litIcon]];
// @ts-expect-error unstructured objects cannot serve as a Lit child
const emptyObject: ChipElement["icon"] = {};
const valid: [VueChip["icon"], SvelteChip["icon"], ChipComponent["icon"], ChipElement["icon"]] = [vueIcon, snippet, template, litIcon];
const object = { unexpected: true };
// @ts-expect-error object data is not a VNode
const vueBad: VueChip["icon"] = object;
// @ts-expect-error object data is not a Snippet
const svelteBad: SvelteChip["icon"] = object;
// @ts-expect-error object data is not a template reference
const angularBad: ChipComponent["icon"] = object;
// @ts-expect-error object data is not a Lit child
const litBad: ChipElement["icon"] = object;`,
  },
  ...["react", "vue", "svelte"].flatMap(framework =>
    [null, "label", "fieldLabel"].map(missing => ({
      name: `${framework}-otp-${missing ?? "localized"}`,
      ...(missing ? { error: framework === "vue" ? 2322 : 2741, count: 1, fragment: `Property '${missing}' is missing` } : {}),
      source: `
import type { OTPProps } from "@fsds/${framework}";
const props: OTPProps = { ${missing === "label" ? "" : 'label: "رمز",'} ${missing === "fieldLabel" ? "" : 'fieldLabel: "رقم",'} };`,
    }))),

  ...[null, "triggerLabel", "searchLabel"].map(missing => ({
    name: `select-provider-${missing ?? "localized"}`,
    ...(missing ? { error: 2769, count: 1, fragment: `Property '${missing}' is missing` } : {}),
    source: `
import { createElement } from "react";
import { Select } from "@fsds/react";
import { FsdsMessagesProvider } from "@fsds/react/primitives";
const messages = { Select: { triggerLabel: "المدينة", searchLabel: "البحث" } };
const props = { options: [], ${missing === "triggerLabel" ? "" : 'triggerLabel: "المدينة",'} ${missing === "searchLabel" ? "" : 'searchLabel: "البحث",'} };
createElement(FsdsMessagesProvider, { messages }, createElement(Select, props));`,
  })),
  {
    name: "select-direct-labels",
    source: selectImports + `
const props = { options: [], triggerLabel: "المدينة", searchLabel: "البحث", ariaDescribedby: "hint" };
const r: R = props; const v: V = props; const s: S = props;`,
  },
  ...["triggerLabel", "searchLabel"].flatMap(missing =>
    [["react", "R", 2741], ["vue", "V", 2322], ["svelte", "S", 2741]].map(([framework, type, error]) => ({
      name: `select-${framework}-missing-${missing}`, error, count: 1,
      fragment: `Property '${missing}' is missing`,
      source: selectImports + `
const props = { options: [], ${missing === "triggerLabel" ? "searchLabel" : "triggerLabel"}: "المدينة" };
const invalid: ${type} = props;`,
    }))),
  {
    name: "breadcrumbs-localized-optional-separator",
    source: breadcrumbsWebImports + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}Missing: ${type} = { ariaLabel: "المسار" };
const ${type.toLowerCase()}Literal: ${type} = { ariaLabel: "المسار", separator: "日本語" };
const ${type.toLowerCase()}Empty: ${type} = { ariaLabel: "المسار", separator: "" };
const ${type.toLowerCase()}Cleared: ${type} = { ariaLabel: "المسار", separator: undefined };`).join("\n"),
  },
  {
    name: "invalid-breadcrumbs-separator", error: 2322, count: 5, fragment: "number",
    source: breadcrumbsWebImports + ["R", "V", "S", "A", "L"].map(type => `const ${type.toLowerCase()}: ${type} = { ariaLabel: "المسار", separator: 42 };`).join("\n"),
  },
  {
    name: "blockquote-optional-source-url",
    source: blockquoteWebImports + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}Missing: ${type} = {};
const ${type.toLowerCase()}Source: ${type} = { cite: "https://example.test/مصدر/日本語?edition=2" };
const ${type.toLowerCase()}Relative: ${type} = { cite: "../source?edition=3" };
const ${type.toLowerCase()}Empty: ${type} = { cite: "" };
const ${type.toLowerCase()}Undefined: ${type} = { cite: undefined };`).join("\n"),
  },
  {
    name: "invalid-blockquote-source-url", error: 2322, count: 5, fragment: "number",
    source: blockquoteWebImports + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}: ${type} = { cite: 42 };`).join("\n"),
  },
  {
    name: "postcard-public-message-providers",
    source: `
import { FsdsMessagesProvider } from "@fsds/react/primitives";
import { provideFsdsMessages as vueMessages } from "@fsds/vue";
import { setFsdsMessages as svelteMessages } from "@fsds/svelte/primitives";
import { provideFsdsMessages as angularMessages, type FsdsMessageCatalog } from "@fsds/angular";
import { setFsdsMessages as litMessages } from "@fsds/lit/primitives";
const catalog: FsdsMessageCatalog = { Postcard: { likes: "{count} إعجاب", postLabel: "{name} の投稿" } };
void [FsdsMessagesProvider, vueMessages, svelteMessages, angularMessages, litMessages, catalog];`,
  },
  {
    name: "postcard-engagement-values",
    source: postcardWebImports + postcardBase + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}Value: ${type}Value = "١٬٢٣٤";
const ${type.toLowerCase()}Stats: ${type}Stats = { likes: 42, replies: 0, reposts: ${type.toLowerCase()}Value };
const ${type.toLowerCase()}Formatted: ${type}Stats = { likes: ${type.toLowerCase()}Value, replies: "٠", reposts: "١٤" };
const ${type.toLowerCase()}: ${type}Props = { ...base, stats: ${type.toLowerCase()}Stats };`).join("\n"),
  },
  ...["stats", "author"].map(field => ({
    name: "missing-postcard-" + field, error: [2322, 2741], count: 5, fragment: field,
    source: postcardWebImports + postcardBase + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}: ${type}Props = { postId: "packed", postLabel: "投稿 {name}", likesLabel: "{count} إعجاب", repliesLabel: "{count} رد", repostsLabel: "再共有 {count}", timestamp: "2026-11-01", ${field === "stats" ? "author: base.author" : "stats: { likes: 42, replies: 0, reposts: 14 }"} };`).join("\n"),
  })),
  ...[["boolean", "true", "boolean"], ["object", "{ count: 42 }", "count"]].map(([kind, value, fragment]) => ({
    name: "invalid-postcard-" + kind + "-stat", error: 2322, count: 5, fragment,
    source: postcardWebImports + ["R", "V", "S", "A", "L"].map(type => `
const ${type.toLowerCase()}: ${type}Stats = { likes: ${value}, replies: 0, reposts: 14 };`).join("\n"),
  })),
  {
    name: "invalid-managed-link-tab-order", error: 2353, fragment: "tabIndex",
    source: `import type { LinksProps } from "@fsds/react"; const link: LinksProps = { tabIndex: -1 };`
  },
  {
    name: "portable-link-activation",
    source: `
import type { LinksProps as R, LinkActivationEvent as RE } from "@fsds/react";
import type { LinksProps as V, LinkActivationEvent as VE } from "@fsds/vue";
import type { LinksProps as S, LinkActivationEvent as SE } from "@fsds/svelte";
import type { LinksComponent as A, LinkActivationEvent as AE } from "@fsds/angular";
import type { LinksElement as L, LinkActivationEvent as LE } from "@fsds/lit";
const cancel = (event: RE) => { if (!event.defaultPrevented) event.preventDefault(); };
const r: R = { disabled: true, onClick: cancel }; const v: V = { onClick: cancel }; const s: S = { onClick: cancel };
const a: A["onClick"] = cancel; const l: L["onClick"] = cancel;
const event = { defaultPrevented: false, preventDefault() {} };
const same: [RE, VE, SE, AE, LE] = [event, event, event, event, event];
`
  },
  {
    name: "invalid-link-activation-payload", error: 2322, count: 5, fragment: "number",
    source: `
import type { LinksProps as R } from "@fsds/react";
import type { LinksProps as V } from "@fsds/vue";
import type { LinksProps as S } from "@fsds/svelte";
import type { LinksComponent as A } from "@fsds/angular";
import type { LinksElement as L } from "@fsds/lit";
const wrong = (event: number) => {};
const r: R = { onClick: wrong }; const v: V = { onClick: wrong }; const s: S = { onClick: wrong };
const a: A["onClick"] = wrong; const l: L["onClick"] = wrong;
`
  },
  {
    name: "native-table-accessibility-attributes",
    source: `
import type { TableHeaderCellProps as R } from "@fsds/react";
import type { TableHeaderCellProps as V } from "@fsds/vue";
import type { TableHeaderCellProps as S } from "@fsds/svelte";
import type { TableHeaderCellAttributes as L } from "@fsds/lit";
const attributes = { headers: "group", abbr: "Pl.", ariaSort: "ascending", lang: "fr", dir: "ltr", title: "Nombre de places" } as const;
const r: R = attributes; const v: V = attributes; const s: S = attributes; const l: L = attributes;
`
  },
  {
    name: "invalid-table-sort", error: 2322, count: 4, fragment: "random",
    source: `
import type { TableHeaderCellProps as R } from "@fsds/react";
import type { TableHeaderCellProps as V } from "@fsds/vue";
import type { TableHeaderCellProps as S } from "@fsds/svelte";
import type { TableHeaderCellAttributes as L } from "@fsds/lit";
const r: R = { ariaSort: "random" }; const v: V = { ariaSort: "random" }; const s: S = { ariaSort: "random" }; const l: L = { ariaSort: "random" };
`
  },
  {
    name: "invalid-table-direction", error: 2322, count: 4, fragment: "backwards",
    source: `
import type { TableHeaderCellProps as R } from "@fsds/react";
import type { TableHeaderCellProps as V } from "@fsds/vue";
import type { TableHeaderCellProps as S } from "@fsds/svelte";
import type { TableHeaderCellAttributes as L } from "@fsds/lit";
const r: R = { dir: "backwards" }; const v: V = { dir: "backwards" }; const s: S = { dir: "backwards" }; const l: L = { dir: "backwards" };
`
  },
  {
    name: "invalid-table-headers", error: 2322, count: 4, fragment: "number",
    source: `
import type { TableCellProps as R } from "@fsds/react";
import type { TableCellProps as V } from "@fsds/vue";
import type { TableCellProps as S } from "@fsds/svelte";
import type { TableCellAttributes as L } from "@fsds/lit";
const r: R = { headers: 42 }; const v: V = { headers: 42 }; const s: S = { headers: 42 }; const l: L = { headers: 42 };
`
  },
  {
    name: "lit-native-table",
    source: `
import { TableElement, tableCaption, tableHead, tableBody, tableFooter, tableRow, tableHeaderCell, tableCell, type TableCellAttributes, type TableHeaderCellAttributes } from "@fsds/lit";
const cell: TableCellAttributes = { id: "total", style: "color: red", colSpan: 2, rowSpan: 1, class: "consumer-cell", "data-testid": "total" };
const header: TableHeaderCellAttributes = { scope: "col", colSpan: 2 };
const table = new TableElement();
table.renderContent = slot => [tableCaption(slot ?? "Orders"), tableHead(tableRow(tableHeaderCell("Name", header))), tableBody(tableRow(tableCell("Ada", cell))), tableFooter(tableRow(tableCell("Total")))];
`
  },
  {
    name: "lit-invalid-table-span", error: 2322, count: 1, fragment: "string",
    source: `import { tableCell } from "@fsds/lit"; tableCell("Total", { colSpan: "wide" });`
  },
  {
    name: "lit-invalid-table-scope", error: 2322, count: 1, fragment: "diagonal",
    source: `import { tableHeaderCell } from "@fsds/lit"; tableHeaderCell("Name", { scope: "diagonal" });`
  },
  {
    name: "lit-invalid-table-content", error: 2322, count: 1, fragment: "number",
    source: `import { TableElement } from "@fsds/lit"; new TableElement().renderContent = 42;`
  },
  {
    name: "collided-values-and-types",
    source: `
import { SelectOption as VueOptionComponent, CodeBlockToken as VueTokenComponent, type SelectOption as VOption, type CodeBlockToken as VToken } from "@fsds/vue";
import { SelectOption as SvelteOptionComponent, CodeBlockToken as SvelteTokenComponent, type SelectOption as SOption, type CodeBlockToken as SToken } from "@fsds/svelte";
const vOption: VOption = { value: "one", label: "One" };
const sOption: SOption = { value: "one", label: "One" };
const vToken: VToken = { kind: "plain", text: "text" };
const sToken: SToken = { kind: "plain", text: "text" };
void [VueOptionComponent, VueTokenComponent, SvelteOptionComponent, SvelteTokenComponent];
`
  },
  {
    name: "invalid-token-kind", error: 2322, count: 2, fragment: "invalid",
    source: `
import type { CodeBlockToken as V } from "@fsds/vue";
import type { CodeBlockToken as S } from "@fsds/svelte";
const v: V = { kind: "invalid", text: "text" };
const s: S = { kind: "invalid", text: "text" };
`
  },
  {
    "name": "valid",
    "source": "\nimport { Button as ReactButton, type ButtonProps as ReactButtonProps } from \"@fsds/react\";\nimport { Button as VueButton, type ButtonProps as VueButtonProps, type SelectOption as VueSelectOption, type CalendarMode as VueCalendarMode, type TabsTabProps as VueTabsTabProps, type TableCellProps as VueTableCellProps, type StackProps as VueStackProps } from \"@fsds/vue\";\nimport { Button as SvelteButton, type ButtonProps as SvelteButtonProps, type SelectOption as SvelteSelectOption, type CalendarMode as SvelteCalendarMode, type TabsTabProps as SvelteTabsTabProps, type TableCellProps as SvelteTableCellProps, type StackProps as SvelteStackProps } from \"@fsds/svelte\";\nimport { ButtonComponent, type ButtonVariant as AngularButtonVariant } from \"@fsds/angular\";\nimport { ButtonElement, type ButtonVariant as LitButtonVariant, type ListAs } from \"@fsds/lit\";\nconst react: ReactButtonProps = { variant: \"primary\" };\nconst vue: VueButtonProps = { variant: \"primary\" };\nconst svelte: SvelteButtonProps = { variant: \"primary\" };\nconst vueOption: VueSelectOption = { value: \"one\", label: \"One\" };\nconst svelteOption: SvelteSelectOption = { value: \"one\", label: \"One\" };\nconst vueMode: VueCalendarMode = \"range\";\nconst svelteMode: SvelteCalendarMode = \"range\";\nconst vueTab: VueTabsTabProps = { value: \"one\" };\nconst svelteTab: SvelteTabsTabProps = { value: \"one\" };\nconst vueCell: VueTableCellProps = { colSpan: 2 };\nconst svelteCell: SvelteTableCellProps = { colSpan: 2 };\nconst vueStack: VueStackProps = { layout: \"inline-stack\" };\nconst svelteStack: SvelteStackProps = { layout: \"inline-stack\" };\nconst angularVariant: AngularButtonVariant = \"primary\";\nconst litVariant: LitButtonVariant = \"primary\";\nconst angularProperty: NonNullable<ButtonComponent[\"variant\"]> = \"primary\";\nconst litProperty: NonNullable<ButtonElement[\"variant\"]> = \"primary\";\nconst listAs: ListAs = \"ul\";\nvoid [ReactButton, VueButton, SvelteButton, ButtonComponent, ButtonElement];\n"
  },
  {
    "name": "invalid-alias-variants",
    "error": 2322,
    "count": 5,
    "fragment": "invalid",
    "source": "\nimport type { ButtonVariant as R } from \"@fsds/react\";\nimport type { ButtonVariant as V } from \"@fsds/vue\";\nimport type { ButtonVariant as S } from \"@fsds/svelte\";\nimport type { ButtonVariant as A } from \"@fsds/angular\";\nimport type { ButtonVariant as L } from \"@fsds/lit\";\nconst r: R = \"invalid\"; const v: V = \"invalid\"; const s: S = \"invalid\"; const a: A = \"invalid\"; const l: L = \"invalid\";"
  },
  {
    "name": "invalid-prop-variants",
    "error": 2322,
    "count": 2,
    "fragment": "invalid",
    "source": "\nimport type { ButtonProps as V } from \"@fsds/vue\";\nimport type { ButtonProps as S } from \"@fsds/svelte\";\nconst v: V = { variant: \"invalid\" }; const s: S = { variant: \"invalid\" };"
  },
  {
    "name": "invalid-options",
    "error": 2322,
    "count": 2,
    "fragment": "number",
    "source": "\nimport type { SelectOption as V } from \"@fsds/vue\";\nimport type { SelectOption as S } from \"@fsds/svelte\";\nconst v: V = { value: 3, label: \"Three\" }; const s: S = { value: 3, label: \"Three\" };"
  },
  {
    "name": "missing-required-part",
    "error": [
      2322,
      2741
    ],
    "count": 2,
    "fragment": "value",
    "source": "\nimport type { TabsTabProps as V } from \"@fsds/vue\";\nimport type { TabsTabProps as S } from \"@fsds/svelte\";\nconst v: V = {}; const s: S = {};"
  },
  {
    "name": "invalid-cell-span",
    "error": 2322,
    "count": 2,
    "fragment": "string",
    "source": "\nimport type { TableCellProps as V } from \"@fsds/vue\";\nimport type { TableCellProps as S } from \"@fsds/svelte\";\nconst v: V = { colSpan: \"wide\" }; const s: S = { colSpan: \"wide\" };"
  },
  {
    "name": "invalid-stack-layout",
    "error": 2322,
    "count": 2,
    "fragment": "grid",
    "source": "\nimport type { StackProps as V } from \"@fsds/vue\";\nimport type { StackProps as S } from \"@fsds/svelte\";\nconst v: V = { layout: \"grid\" }; const s: S = { layout: \"grid\" };"
  }
];

export const nativeCases = [
  ...dismissalCases("react-native"),
  navListCase("react-native"),
  {
    name: "breadcrumbs-localized-optional-separator",
    source: `import type { BreadcrumbsProps } from "@fsds/react-native";
const omitted: BreadcrumbsProps = { ariaLabel: "المسار" };
const literal: BreadcrumbsProps = { separator: "日本語", ariaLabel: "مسار التنقل" };
const empty: BreadcrumbsProps = { ariaLabel: "المسار", separator: "" };
const cleared: BreadcrumbsProps = { ariaLabel: "المسار", separator: undefined };`,
  },
  {
    name: "invalid-breadcrumbs-separator", error: 2322, fragment: "number",
    source: `import type { BreadcrumbsProps } from "@fsds/react-native"; const trail: BreadcrumbsProps = { ariaLabel: "المسار", separator: 42 };`,
  },
  {
    name: "blockquote-optional-source-url-compatibility",
    source: `
import type { BlockquoteProps } from "@fsds/react-native";
const omitted: BlockquoteProps = {};
const source: BlockquoteProps = { cite: "https://example.test/مصدر/日本語" };
const empty: BlockquoteProps = { cite: "" };
const cleared: BlockquoteProps = { cite: undefined };
`,
  },
  {
    name: "invalid-blockquote-source-url", error: 2322, fragment: "number",
    source: `import type { BlockquoteProps } from "@fsds/react-native"; const quote: BlockquoteProps = { cite: 42 };`,
  },
  {
    name: "postcard-engagement-values",
    source: postcardNativeImports + postcardBase + `
const value: PostcardStatValue = "١٬٢٣٤";
const stats: PostcardStats = { likes: 42, replies: 0, reposts: value };
const formatted: PostcardStats = { likes: value, replies: "٠", reposts: "١٤" };
const post: PostcardProps = { ...base, stats, children: "مرحبا 日本語" };`,
  },
  ...["stats", "author"].map(field => ({
    name: "missing-postcard-" + field, error: [2322, 2741], fragment: field,
    source: postcardNativeImports + postcardBase + `
const post: PostcardProps = { postId: "packed", postLabel: "投稿 {name}", likesLabel: "{count} إعجاب", repliesLabel: "{count} رد", repostsLabel: "再共有 {count}", timestamp: "2026-11-01", ${field === "stats" ? "author: base.author" : "stats: { likes: 42, replies: 0, reposts: 14 }"} };`,
  })),
  ...[["boolean", "true", "boolean"], ["object", "{ count: 42 }", "count"]].map(([kind, value, fragment]) => ({
    name: "invalid-postcard-" + kind + "-stat", error: 2322, fragment,
    source: postcardNativeImports + `const stats: PostcardStats = { likes: ${value}, replies: 0, reposts: 14 };`,
  })),
  {
    name: "portable-link-activation",
    source: `
import type { LinksProps, LinkActivationEvent } from "@fsds/react-native";
const cancel = (event: LinkActivationEvent) => { if (!event.defaultPrevented) event.preventDefault(); };
const link: LinksProps = { href: "https://example.test/docs", disabled: true, onClick: cancel, children: "المستندات" };
`
  },
  {
    name: "invalid-link-activation-payload", error: 2322, fragment: "number",
    source: `import type { LinksProps } from "@fsds/react-native"; const link: LinksProps = { onClick: (event: number) => {} };`
  },
  {
    name: "readonly-link-activation-state", error: 2540, fragment: "defaultPrevented",
    source: `import type { LinkActivationEvent } from "@fsds/react-native"; function cancel(event: LinkActivationEvent) { event.defaultPrevented = true; }`
  },
  {
    "name": "valid",
    "source": "\nimport { Button, type ButtonProps, type ButtonVariant, type SelectOption } from \"@fsds/react-native\";\nimport type { StackProps } from \"@fsds/react-native/primitives\";\nimport type { FsdsTheme } from \"@fsds/react-native/tokens\";\nconst button: ButtonProps = { variant: \"primary\" };\nconst variant: ButtonVariant = \"outline\";\nconst option: SelectOption = { value: \"one\", label: \"One\" };\nconst stack: StackProps = { layout: \"native\" };\nconst theme: FsdsTheme = { brand: \"consumer\", tokens: { \"color.example\": \"#123456\" } };\nvoid Button;"
  },
  {
    "name": "invalid-variant",
    "error": 2322,
    "fragment": "invalid",
    "source": "\nimport type { ButtonVariant } from \"@fsds/react-native\";\nconst variant: ButtonVariant = \"invalid\";"
  },
  {
    "name": "invalid-option",
    "error": 2322,
    "fragment": "number",
    "source": "\nimport type { SelectOption } from \"@fsds/react-native\";\nconst option: SelectOption = { value: 3, label: \"Three\" };"
  }
];
