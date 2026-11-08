import { describe, expect, it } from "vitest";
import ts from "typescript";
import type { ComponentContract, StyleEntry } from "../../contract.js";
import { buildComponentIR, type ComponentIR } from "../../ir.js";
import { corpusIR, loadCorpusContract } from "../corpus-fixtures.js";
import { generateReactNativeComponentSource } from "./component-source.js";

type Styles = NonNullable<ComponentContract["styles"]>;
type Host = { type: unknown; props: Record<string, unknown> };
const direction = (literal: string, platforms: StyleEntry["platforms"] = ["ios", "android"]): StyleEntry => ({ literal, platforms });

function renamedIR(styles: Styles = {
  "--stacked __entries": { "flex-direction": direction("column") },
  "--inline __entries": { "flex-direction": direction("row") },
}): ComponentIR {
  const authored = JSON.parse(JSON.stringify(loadCorpusContract("NavList"))
    .replaceAll("NavList", "RouteGroup")
    .replaceAll("nav-list", "route-group")
    .replaceAll("navlist", "routegroup")
    .replaceAll("orientation", "arrangement")
    .replaceAll("vertical", "stacked")
    .replaceAll("horizontal", "inline")
    .replaceAll('"list"', '"entries"')) as ComponentContract;
  authored.styles = styles;
  const ir = buildComponentIR(authored);
  ir.cssBlocks = []; // Native part layout must consume source-bearing IR.
  return ir;
}

function evaluate(source: string, dependencies: Record<string, unknown>): Record<string, unknown> {
  const compiled = ts.transpileModule(source, {
    fileName: "fixture.tsx",
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  });
  expect(compiled.diagnostics?.filter(diagnostic => diagnostic.category === ts.DiagnosticCategory.Error)).toEqual([]);
  const exports: Record<string, unknown> = {};
  const require = (name: string): unknown => {
    if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected generated dependency: ${name}`);
    return dependencies[name];
  };
  new Function("require", "exports", compiled.outputText)(require, exports);
  return exports;
}

/** Execute emitted component/styles with explicit React/RN boundary stubs. */
function emittedConsumer(ir: ComponentIR, platform: "ios" | "android" = "ios") {
  const files = generateReactNativeComponentSource(ir);
  const native = {
    View: "View", Text: "Text", Image: "Image", Pressable: "Pressable",
    StyleSheet: { create: (styles: Record<string, unknown>) => styles },
    Platform: { select: (values: Record<string, unknown>) => values[platform] ?? values.default },
  };
  const tokens = {
    useFsdsTheme: () => undefined,
    definedStyle: (style: Record<string, unknown>) => Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)),
  };
  const styles = evaluate(files.stylesFile, {
    "react-native": native,
    "../../tokens": tokens,
    [`./${ir.name}.tokens`]: { [`resolve${ir.name}Tokens`]: () => ({}) },
  });
  const jsx = (type: unknown, props: Record<string, unknown>): Host => ({ type, props });
  const component = evaluate(files.componentFile, {
    "react-native": native,
    react: { useMemo: <T>(factory: () => T): T => factory() },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "../../tokens": tokens,
    "../../primitives/text-children": { renderTextChildren: (children: unknown) => children },
    [`./${ir.name}.styles`]: styles,
  });
  return component[ir.name] as (props: Record<string, unknown>) => Host;
}

function flatten(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
  return style && typeof style === "object" ? style as Record<string, unknown> : {};
}
function inner(root: Host): Host {
  const child = root.props.children;
  if (!child || typeof child !== "object" || Array.isArray(child) || !("props" in child)) throw new Error("Expected one native inner host");
  return child as Host;
}

describe("React Native authored part variants", () => {
  it.each(["ios", "android"] as const)("executes renamed axes/defaults on the inner View on %s without CSS blocks", platform => {
    const render = emittedConsumer(renamedIR(), platform);
    for (const [arrangement, expected] of [[undefined, "column"], ["stacked", "column"], ["inline", "row"]] as const) {
      const root = render({ arrangement, children: ["A", "B"] });
      expect(root.type).toBe("View");
      expect(flatten(root.props.style).flexDirection).toBeUndefined();
      expect(inner(root).type).toBe("View");
      expect(flatten(inner(root).props.style).flexDirection).toBe(expected);
      expect(inner(root).props.children).toEqual(["A", "B"]);
    }
  });
  it.each(["row", "column", "row-reverse", "column-reverse"])("admits the native enum value %s", value => {
    const render = emittedConsumer(renamedIR({ "--inline __entries": { "flex-direction": direction(value) } }));
    expect(flatten(inner(render({ arrangement: "inline" })).props.style).flexDirection).toBe(value);
  });
  it("preserves source order when equivalent authored selectors overlap", () => {
    const rules: Styles = {
      "--inline __entries": { "flex-direction": direction("row") },
      ".route-group--inline .route-group__entries": { "flex-direction": direction("column") },
    };
    const forward = emittedConsumer(renamedIR(rules));
    const reverse = emittedConsumer(renamedIR(Object.fromEntries(Object.entries(rules).reverse())));
    expect(flatten(inner(forward({ arrangement: "inline" })).props.style).flexDirection).toBe("column");
    expect(flatten(inner(reverse({ arrangement: "inline" })).props.style).flexDirection).toBe("row");
  });
  it("omits an inactive platform declaration without erasing an earlier rule", () => {
    const ir = renamedIR({
      "--inline __entries": { "flex-direction": direction("column") },
      ".route-group--inline .route-group__entries": { "flex-direction": direction("row", ["ios"]) },
    });
    expect(flatten(inner(emittedConsumer(ir, "ios")({ arrangement: "inline" })).props.style).flexDirection).toBe("row");
    expect(flatten(inner(emittedConsumer(ir, "android")({ arrangement: "inline" })).props.style).flexDirection).toBe("column");
  });
  const rejected: Array<[string, Styles]> = [
    ["web-only", { "--inline __entries": { "flex-direction": direction("row", ["web"]) } }],
    ["invalid native enum", { "--inline __entries": { "flex-direction": direction("sideways") } }],
    ["unsupported property", { "--inline __entries": { opacity: direction("0.5") } }],
    ["token-backed enum", { "--inline __entries": { "flex-direction": { resolvesTo: "route-group.direction", fallback: "row" } } }],
    ["pseudo-element", { "--inline __entries::before": { "flex-direction": direction("row") } }],
    ["mixed state", { "--inline __entries:active": { "flex-direction": direction("row") } }],
    ["unknown part", { "--inline __missing": { "flex-direction": direction("row") } }],
    ["unknown variant", { "--surprise __entries": { "flex-direction": direction("row") } }],
    ["unconditional part", { entries: { "flex-direction": direction("row") } }],
    ["root target", { "--inline": { "flex-direction": direction("row") } }],
  ];
  it.each(rejected)("does not emit or consume a part variant for %s", (_name, styles) => {
    const ir = renamedIR(styles), files = generateReactNativeComponentSource(ir);
    expect(files.stylesFile).not.toContain("partVariant_");
    expect(files.componentFile).not.toContain("arrangement =");
    expect(flatten(inner(emittedConsumer(ir)({ arrangement: "inline" })).props.style).flexDirection).toBeUndefined();
  });
  it("retains the literal native default of a web-editable design binding", () => {
    const ir = renamedIR({ "--inline __entries": { "flex-direction": {
      ...direction("row", ["web", "ios", "android"]),
      design: { property: "layout.direction", slot: "route-group.design.entries.direction" },
    } } });
    for (const platform of ["ios", "android"] as const) {
      expect(flatten(inner(emittedConsumer(ir, platform)({ arrangement: "inline" })).props.style).flexDirection).toBe("row");
    }
  });
  it("excludes native Text hosts and descendants replaced by content", () => {
    const textIR = renamedIR();
    textIR.dom!.children[0]!.tag = "p";
    expect(generateReactNativeComponentSource(textIR).stylesFile).not.toContain("partVariant_");
    expect(inner(emittedConsumer(textIR)({ arrangement: "inline" })).type).toBe("Text");
    const replacedIR = renamedIR();
    replacedIR.dom!.content = { kind: "literal", value: "Replacement" };
    expect(generateReactNativeComponentSource(replacedIR).stylesFile).not.toContain("partVariant_");
    expect(inner(emittedConsumer(replacedIR)({ arrangement: "inline" })).props.children).toBe("Replacement");
  });
  it("leaves the compound-selection renderer outside this lowering", () => {
    const ir = corpusIR("Tabs");
    ir.nativeStyleRules!.rules.push({ sourceKey: "probe", part: "list", predicates: [{ kind: "variant", axis: "orientation", value: "vertical" }], declarations: [{ property: "flex-direction", value: "row", platforms: ["ios", "android"] }] });
    expect(generateReactNativeComponentSource(ir).stylesFile).not.toContain("partVariant_");
  });
});
