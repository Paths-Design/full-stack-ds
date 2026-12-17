/** emitters/content.ts — extracted from component-source.ts under
 * CODEGEN-NATIVE-EMITTER-SPLIT-01 (verbatim move; generated output
 * byte-identical). See component-source.ts for the dispatch order. */
import { kotlinEnumName, kotlinParamName, packageSegment, pascalCase } from "../kotlin/naming.js";
import { PROGRESS_SIZE_PREFIX, PROGRESS_THICKNESS_PREFIX, TYPOGRAPHY_SIZE_INFIX, TYPOGRAPHY_WEIGHT_PREFIX } from "../kotlin/grammar.js";
import { collectVariantAxes, emitAxisSlotLookup, emitChromeModifier, emitChromeVals, emitThemeHeader, findLayeredSlot, findLayeredSlotAny, findTokenSlot, resolveStaticChrome, tokenConstName } from "../chrome.js";
import { emitComponentReference, referenceImports, referenceNodes, referenceParameterLines } from "../references.js";
import type { ComponentIR } from "../../../ir.js";
import { kotlinMetadataText, kotlinStringDefault } from "../messages.js";
import { nativeMetadataTextPlan } from "../../../native-metadata-text.js";
import { projectedCollections } from "../../../projected-collection.js";
import { conventionalProp, domGlyph, expansionChannel, hasBooleanConventionalProp, orientationEnumValues } from "../../native-emission-class.js";

/**
 * Static-content composable: a passive root whose content is the consumer's
 * composable lambda, with chrome (padding/background/radius/foreground)
 * resolved from the component's token scopes through the theme. Variant
 * axes lower to enums; layered resolution prefers the active variant scope
 * over root — the same ordering the projected-children path uses.
 */
export function emitStaticContent(ir: ComponentIR): string {
  const metadata = nativeMetadataTextPlan(ir);
  const name = ir.name;
  const regionLabel = ir.root.persistentRegionLabel;
  const regionLabelName = regionLabel ? kotlinParamName(regionLabel.safeName) : undefined;
  const regionLabelDefault = kotlinStringDefault(ir, regionLabel);
  const metadataModifier = metadata?.label ? `.semantics(mergeDescendants = false) { contentDescription = ${kotlinMetadataText(ir, metadata, metadata.label)} }` : "";
  const regionModifier = (!regionLabel ? "" : !regionLabel.required && regionLabelDefault === null
    ? `.then(if (${regionLabelName} != null) Modifier.semantics(mergeDescendants = false) { contentDescription = ${regionLabelName} } else Modifier)`
    : `.semantics(mergeDescendants = false) { contentDescription = ${regionLabelName} }`) + metadataModifier;
  const segment = packageSegment(name);
  const axes = Object.keys(ir.variants ?? {}).map((axis) => {
    const values = ir.variants[axis] ?? [];
    const prop = ir.styledProps.find((p) => p.safeName === axis);
    const defaultExpr =
      prop?.defaultExpr?.replace(/^["']|["']$/g, "") ?? values[0];
    return {
      propName: prop?.safeName ?? axis,
      enumName: `${name}${pascalCase(axis)}`,
      values,
      defaultExpr,
    };
  });
  const variantKeysKt = axes
    .map((a) => `"variant_" + ${kotlinParamName(a.propName)}.name.lowercase()`)
    .join(", ");

  // Chrome roles resolve through the corpus suffix grammar; a role slot that
  // the component does not carry is OMITTED entirely — never a dead
  // `layeredSlot("")` lookup (A1).
  const slots = resolveStaticChrome(ir);
  const { fgSlot } = slots;
  const usesTheme = ir.tokenScopes.length > 0;

  // Typography-bearing content root: the scopes carry text-size slots
  // (`text.size.*`) — the same slot evidence the parity ratchet keys on, so
  // this generalizes to any content root without component-name lore.
  const isTypographyRoot = ir.tokenScopes.some((s) =>
    s.values.some((v) => v.name.includes(TYPOGRAPHY_SIZE_INFIX)),
  );
  // The typography weight axis: the variant axis whose values name the
  // corpus's `text.typography.fontWeight.<value>` slots.
  const weightAxis = axes.find((a) =>
    ir.tokenScopes.some((s) =>
      s.values.some((v) => v.name === `${TYPOGRAPHY_WEIGHT_PREFIX}${a.values[0]}`),
    ),
  );
  // A TextStyle is emitted only when both typography facts hold: text-size
  // slots exist AND a weight axis names the fontWeight slots.
  const emitsTextStyle = isTypographyRoot && weightAxis !== undefined;
  // Weight-value → slot-name vocabulary: normal lowers to the "regular" slot
  // and semibold to "medium" (the corpus slot vocabulary, mirrored from the
  // RN emitter's per-value entries).
  const WEIGHT_SLOT_SYNONYM: Record<string, string> = {
    normal: "regular",
    semibold: "medium",
  };
  // Element-tag union prop (`as`: p/span/div/h1-h6): a designed prop whose
  // defined-type union is entirely element tags. General over the union
  // values; heading semantics derive from h1-h6, never from names.
  const ELEMENT_TAGS = new Set(["p", "span", "div", "h1", "h2", "h3", "h4", "h5", "h6"]);
  const elementProp = ir.styledProps.find((p) =>
    p.typeRefs.some((ref) => {
      const def = ir.definedTypes[ref];
      return (
        def?.kind === "union" &&
        (def.values?.length ?? 0) > 0 &&
        def.values!.every((v) => ELEMENT_TAGS.has(v))
      );
    }),
  );
  const elementTypeRef = elementProp?.typeRefs.find(
    (r) => ir.definedTypes[r]?.kind === "union",
  );
  const elementType = elementTypeRef ? ir.definedTypes[elementTypeRef] : undefined;
  const elementAxis = elementProp && elementType
    ? {
        propName: elementProp.safeName,
        typeName: elementTypeRef!,
        values: elementType.values as string[],
        defaultExpr:
          elementProp.defaultExpr?.replace(/^["']|["']$/g, "") ?? elementType.values![0],
      }
    : undefined;

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (slots.usesColors) lines.push(`import androidx.compose.foundation.background`);
  if (slots.borderColorSlot) lines.push(`import androidx.compose.foundation.border`);
  lines.push(`import androidx.compose.foundation.layout.Box`);
  if (metadata) {
    lines.push(`import androidx.compose.foundation.layout.Column`);
    lines.push(`import androidx.compose.material3.Text`);
  }
  if (slots.minHeightSlot) lines.push(`import androidx.compose.foundation.layout.height`);
  if (slots.anyPaddingSlot) {
    lines.push(`import androidx.compose.foundation.layout.padding`);
  }
  if (slots.needsClip) lines.push(`import androidx.compose.foundation.shape.RoundedCornerShape`);
  lines.push(`import androidx.compose.runtime.Composable`);
  if (fgSlot) {
    lines.push(`import androidx.compose.runtime.CompositionLocalProvider`);
  }
  lines.push(`import androidx.compose.ui.Modifier`);
  if (slots.needsClip) lines.push(`import androidx.compose.ui.draw.clip`);
  if (slots.usesColors) lines.push(`import androidx.compose.ui.graphics.Color`);
  if (slots.usesDims) lines.push(`import androidx.compose.ui.unit.dp`);
  if (emitsTextStyle) {
    lines.push(`import androidx.compose.ui.text.TextStyle`);
    lines.push(`import androidx.compose.ui.text.font.FontWeight`);
    lines.push(`import androidx.compose.ui.unit.TextUnit`);
  }
  if (elementAxis) {
    lines.push(`import androidx.compose.ui.semantics.heading`);
  }
  if (elementAxis || regionLabel || metadata?.label) {
    lines.push(`import androidx.compose.ui.semantics.semantics`);
  }
  if (regionLabel || metadata?.label) lines.push(`import androidx.compose.ui.semantics.contentDescription`);
  if (usesTheme) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    for (const line of referenceImports(ir)) lines.push(line);
    if (slots.usesColors || slots.borderColorSlot) lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    if (slots.radiusSlot || slots.anyPaddingSlot || slots.minHeightSlot || slots.borderWidthSlot) {
      lines.push(`import com.fullstackds.tokens.toFsdsDp`);
    }
  }
  if (fgSlot) lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  if (emitsTextStyle) {
    lines.push(`import com.fullstackds.tokens.ProvideFsdsTextStyle`);
    lines.push(`import com.fullstackds.tokens.toFsdsSp`);
    lines.push(`import com.fullstackds.tokens.toFsdsWeight`);
  }
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  for (const node of projectedCollections(ir)) lines.push(`// Projected separators for ${node.part} are omitted; authored item content remains consumer supplied.`);
  for (const axis of axes) {
    lines.push(
      `/** ${axis.propName} axis lowered from the contract's ${axis.propName} variant. */`,
    );
    lines.push(
      `enum class ${axis.enumName} { ${axis.values.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  if (elementAxis) {
    lines.push(
      `/** Element-tag prop lowered from the contract's ${elementAxis.propName} union type. */`,
    );
    lines.push(
      `enum class ${elementAxis.typeName} { ${elementAxis.values.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  // AOSP Compose API guideline: `modifier` is the first optional parameter.
  lines.push(`    modifier: Modifier = Modifier,`);
  for (const axis of axes) {
    lines.push(
      `    ${kotlinParamName(axis.propName)}: ${axis.enumName} = ${axis.enumName}.${kotlinEnumName(axis.defaultExpr)},`,
    );
  }
  if (elementAxis) {
    lines.push(
      `    ${kotlinParamName(elementAxis.propName)}: ${elementAxis.typeName} = ${elementAxis.typeName}.${kotlinEnumName(elementAxis.defaultExpr)},`,
    );
  }
  if (regionLabel?.required) lines.push(`    ${regionLabelName}: String,`);
  else if (regionLabel) lines.push(`    ${regionLabelName}: String${regionLabelDefault === null ? "?" : ""} = ${regionLabelDefault ?? "null"},`);
  for (const input of metadata?.inputs ?? []) {
    lines.push(`    ${kotlinParamName(input.name)}: String = "",`);
  }
  lines.push(`    content: @Composable () -> Unit,`);
  lines.push(`) {`);
  if (usesTheme) {
    emitThemeHeader(lines, ir, variantKeysKt);
    const sides = emitChromeVals(lines, slots);
    if (isTypographyRoot && weightAxis) {
      // Typography lowering (FEAT-COMPOSE-TYPOGRAPHY-CONTENT-01): the type
      // scale resolves from the layered scopes — fontSize from the `text.size.md`
      // slot (variant scope first), fontWeight from the `text.typography.
      // fontWeight.<weight>` slot with the corpus value→slot vocabulary.
      lines.push(
        `    val fsdsFontSize = layeredSlot("text.size.md")?.toFsdsSp()`,
      );
      lines.push(`    val fsdsFontWeight = layeredSlot(`);
      lines.push(`        when (${kotlinParamName(weightAxis.propName)}) {`);
      for (const value of weightAxis.values) {
        lines.push(
          `            ${weightAxis.enumName}.${kotlinEnumName(value)} -> "text.typography.fontWeight.${WEIGHT_SLOT_SYNONYM[value] ?? value}"`,
        );
      }
      lines.push(`        },`);
      lines.push(`    )?.toFsdsWeight()`);
      lines.push(
        `    val fsdsTextStyle = TextStyle(fontSize = fsdsFontSize ?: TextUnit.Unspecified, fontWeight = fsdsFontWeight ?: FontWeight.Normal)`,
      );
    }
    lines.push(``);
    emitChromeModifier(lines, slots, sides);
    if (elementAxis) {
      // Element semantics: h1-h6 lower to the heading semantics marker (the
      // union values are the fact — no component names); p/span/div carry no
      // heading. The CMP 1.8.0 desktop semantics artifact exposes only the
      // level-less `heading()` marker (Heading.Level is absent — verified by
      // jar scan), so the H1-H6 level distinction is a named non-claim.
      lines.push(`    val headingModifier = when (${kotlinParamName(elementAxis.propName)}) {`);
      for (const value of elementAxis.values) {
        if (/^h[1-6]$/.test(value)) {
          lines.push(
            `        ${elementAxis.typeName}.${kotlinEnumName(value)} -> Modifier.semantics { heading() }`,
          );
        }
      }
      lines.push(`        else -> Modifier`);
      lines.push(`    }`);
      lines.push(``);
    }
    const decorationRefs = referenceNodes(ir, "decoration");
    const decorationBody = metadata
      ? ["{", "    Column {", ...metadata.leaves.map(leaf => `        ${leaf.kind === "content" ? "content()" : `Text(text = ${kotlinMetadataText(ir, metadata, leaf.source)})`}`), "    }", "}"].join("\n")
      : decorationRefs.length > 0
        ? [
            "{",
            ...decorationRefs.flatMap((ref) => emitComponentReference(ir, ref, "    ")),
            "    content()",
            "}",
          ].join("\n")
        : "{ content() }";
    const box = elementAxis
      ? `Box(modifier.then(chromeModifier).then(headingModifier)${regionModifier}) ${decorationBody}`
      : `Box(modifier.then(chromeModifier)${regionModifier}) ${decorationBody}`;
    // Wrapping: text style outermost (M3 LocalTextStyle bridge), then the
    // content-color provider, then the box — each only when its fact exists.
    const contentLines: string[] = [];
    if (fgSlot) {
      contentLines.push(
        `CompositionLocalProvider(LocalFsdsContentColor provides (contentColor ?: Color.Unspecified)) {`,
      );
      contentLines.push(`    ${box}`);
      contentLines.push(`}`);
    } else {
      contentLines.push(box);
    }
    if (emitsTextStyle) {
      lines.push(`    ProvideFsdsTextStyle(fsdsTextStyle) {`);
      for (const l of contentLines) lines.push(`        ${l}`);
      lines.push(`    }`);
    } else {
      for (const l of contentLines) lines.push(`    ${l}`);
    }
  } else {
    if (metadata) {
      lines.push(`    Box(modifier${regionModifier}) {`, `        Column {`);
      for (const leaf of metadata.leaves) lines.push(`            ${leaf.kind === "content" ? "content()" : `Text(text = ${kotlinMetadataText(ir, metadata, leaf.source)})`}`);
      lines.push(`        }`, `    }`);
    } else lines.push(`    Box(modifier${regionModifier}) { content() }`);
  }
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/** Resolve the text source of a prop-text leaf: a prop binding on the root,
 *  on a single `code` part child, or the source prop of a content transform
 *  (highlight/markdown degrade to their source prop — the swift gate's facts).
 *  The IR owns the content binding shape; no per-component names. */
export function propTextSource(ir: ComponentIR): { prop: string; optionalContent?: boolean } | undefined {
  const direct = ir.dom?.content;
  if (direct && "prop" in direct) return { prop: direct.prop };
  const codeChild = (ir.dom?.children ?? []).find((c) => c.part === "code");
  const nested = codeChild?.content;
  if (nested && "prop" in nested) return { prop: nested.prop };
  const nestedSrc = (nested as { source?: unknown } | undefined)?.source;
  if (nestedSrc && typeof nestedSrc === "object" && "prop" in nestedSrc) {
    return { prop: (nestedSrc as { prop: string }).prop };
  }
  const directSrc = (direct as { source?: unknown } | undefined)?.source;
  if (directSrc && typeof directSrc === "object" && "prop" in directSrc) {
    return { prop: (directSrc as { prop: string }).prop };
  }
  const fallback = (node: NonNullable<ComponentIR["dom"]>): { prop: string; optionalContent: boolean } | undefined => {
    const content = node.content;
    const source = content && "source" in content ? content.source : content;
    if (node.ifProp === "children" && node.ifNegated && source && "prop" in source) {
      return { prop: source.prop, optionalContent: true };
    }
    for (const child of node.children ?? []) {
      const found = fallback(child);
      if (found) return found;
    }
    return undefined;
  };
  return ir.dom ? fallback(ir.dom) : undefined;
}

/** Prop-text leaf: a passive root (no channels, no surface) whose text
 *  content binds to a prop — CodeBlock/CodeSnippet/Markdown. */
export function isPropTextLeaf(ir: ComponentIR): boolean {
  if (!ir.dom || ir.surface != null) return false;
  if (ir.behavior.normalizedChannels.length > 0) return false;
  if (ir.dom.tag === "button" || ir.dom.tag === "input") return false;
  return propTextSource(ir) !== undefined;
}

/**
 * Prop-text leaf composable: foundation BasicText rendering the bound prop,
 * with chrome resolved from the token scopes and the font-size role slot
 * (`*.size.fontSize` / `*.typography.fontSize` — the corpus's
 * text-leaf size vocabulary, distinct from the content-role `text.size.*`).
 */
export function emitPropTextLeaf(ir: ComponentIR): string {
  const name = ir.name;
  const segment = packageSegment(name);
  const slots = resolveStaticChrome(ir);
  const textSource = propTextSource(ir)!;
  const textProp = ir.styledProps.find((p) => p.safeName === textSource.prop);
  const propHasDefault = kotlinStringDefault(ir, textProp) !== null;
  const fontSizeSlot = findLayeredSlotAny(ir, ["root"], [
    ".size.fontSize",
    ".typography.fontSize",
    "text.size.md",
  ]);
  const usesTheme = ir.tokenScopes.length > 0;
  const usesColors = slots.usesColors;
  const emitsTextStyle = Boolean(fontSizeSlot || slots.fgSlot);

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (usesColors) lines.push(`import androidx.compose.foundation.background`);
  if (slots.borderColorSlot) lines.push(`import androidx.compose.foundation.border`);
  lines.push(`import androidx.compose.foundation.text.BasicText`);
  if (textSource.optionalContent) {
    lines.push(`import androidx.compose.foundation.layout.Box`);
    lines.push(`import androidx.compose.runtime.CompositionLocalProvider`);
    lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  }
  if (slots.minHeightSlot) lines.push(`import androidx.compose.foundation.layout.height`);
  if (slots.anyPaddingSlot) lines.push(`import androidx.compose.foundation.layout.padding`);
  if (slots.needsClip) lines.push(`import androidx.compose.foundation.shape.RoundedCornerShape`);
  lines.push(`import androidx.compose.runtime.Composable`);
  lines.push(`import androidx.compose.ui.Modifier`);
  if (slots.needsClip) lines.push(`import androidx.compose.ui.draw.clip`);
  if (usesColors || emitsTextStyle) lines.push(`import androidx.compose.ui.graphics.Color`);
  if (slots.usesDims) lines.push(`import androidx.compose.ui.unit.dp`);
  if (emitsTextStyle) {
    lines.push(`import androidx.compose.ui.text.TextStyle`);
    lines.push(`import androidx.compose.ui.unit.TextUnit`);
  }
  if (usesTheme) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    if (usesColors || slots.borderColorSlot) lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    if (slots.radiusSlot || slots.anyPaddingSlot || slots.minHeightSlot || slots.borderWidthSlot) {
      lines.push(`import com.fullstackds.tokens.toFsdsDp`);
    }
    if (fontSizeSlot) lines.push(`import com.fullstackds.tokens.toFsdsSp`);
  }
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  if (propHasDefault) {
    lines.push(`    modifier: Modifier = Modifier,`);
    lines.push(`    ${textSource.prop}: String = ${kotlinStringDefault(ir, textProp)},`);
  } else {
    lines.push(`    ${textSource.prop}: String,`);
    lines.push(`    modifier: Modifier = Modifier,`);
  }
  if (textSource.optionalContent) lines.push(`    content: (@Composable () -> Unit)? = null,`);
  lines.push(`) {`);
  if (usesTheme) {
    emitThemeHeader(lines, ir, "");
    const sides = emitChromeVals(lines, slots);
    if (fontSizeSlot) {
      lines.push(
        `    val fsdsFontSize = layeredSlot(${JSON.stringify(fontSizeSlot.name)})?.toFsdsSp()`,
      );
    }
    lines.push(``);
    emitChromeModifier(lines, slots, sides);
    lines.push(`    val fsdsTextStyle = TextStyle(`);
    lines.push(
      `        fontSize = ${fontSizeSlot ? "fsdsFontSize ?: TextUnit.Unspecified" : "TextUnit.Unspecified"},`,
    );
    lines.push(
      `        color = ${slots.fgSlot ? "contentColor ?: Color.Unspecified" : "Color.Unspecified"},`,
    );
    lines.push(`    )`);
    if (textSource.optionalContent) {
      lines.push(`    if (content != null) {`);
      lines.push(`        CompositionLocalProvider(LocalFsdsContentColor provides (${slots.fgSlot ? "contentColor ?: Color.Unspecified" : "Color.Unspecified"})) {`);
      lines.push(`            Box(modifier.then(chromeModifier)) { content() }`);
      lines.push(`        }`, `    } else {`);
    }
    lines.push(`    BasicText(`);
    lines.push(`        text = ${textSource.prop},`);
    lines.push(`        modifier = modifier.then(chromeModifier),`);
    lines.push(`        style = fsdsTextStyle,`);
    lines.push(`    )`);
    if (textSource.optionalContent) lines.push(`    }`);
  } else {
    if (textSource.optionalContent) lines.push(`    if (content != null) { Box(modifier) { content() } } else {`);
    lines.push(
      `    BasicText(text = ${textSource.prop}, modifier = modifier, style = TextStyle.Default)`,
    );
    if (textSource.optionalContent) lines.push(`    }`);
  }
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/** Expandable content: a children leaf paired with an `expand*` boolean
 *  channel — Truncate/ShowMore. The expanded channel drives the disclosure
 *  toggle; the toggle's label comes from the IR's conditional content (the
 *  whenTrue/whenFalse props the contract authors). */
export function isExpandableContent(ir: ComponentIR): boolean {
  if (!ir.dom || ir.surface != null) return false;
  const expandChannel = expansionChannel(ir);
  if (!expandChannel) return false;
  let childrenLeaves = 0;
  const walk = (node: NonNullable<ComponentIR["dom"]>): void => {
    if (node.tag === "children" && (node.children ?? []).length === 0) childrenLeaves += 1;
    (node.children ?? []).forEach(walk);
  };
  walk(ir.dom);
  return childrenLeaves >= 1;
}

/** Prop name of a BindingExpression when it is a `prop` binding. */
export function propNameOf(expr: { kind?: string; prop?: string } | undefined): string | undefined {
  if (expr && "prop" in (expr as Record<string, unknown>)) return (expr as { prop: string }).prop;
  return undefined;
}

/** Find the disclosure-toggle dom node (part `toggle` or `trigger`). */
export function findTogglePart(ir: ComponentIR) {
  const walk = (node: NonNullable<ComponentIR["dom"]>): typeof node | undefined => {
    if (node.part === "toggle" || node.part === "trigger") return node;
    for (const child of node.children ?? []) {
      const hit = walk(child);
      if (hit) return hit;
    }
    return undefined;
  };
  return ir.dom ? walk(ir.dom) : undefined;
}

export function emitExpandableContent(ir: ComponentIR): string {
  const name = ir.name;
  const segment = packageSegment(name);
  const slots = resolveStaticChrome(ir);
  const channel = expansionChannel(ir)!;
  const valueProp = channel.valueProp;
  const defaultValueProp = channel.defaultValueProp ?? `${valueProp}Default`;
  const changeProp = channel.changeHandlerProp;
  const toggleNode = findTogglePart(ir);
  const conditional = toggleNode?.content;
  const collapseProp =
    conditional && "whenTrue" in conditional ? propNameOf(conditional.whenTrue) : undefined;
  const expandProp =
    conditional && "whenTrue" in conditional ? propNameOf(conditional.whenFalse) : undefined;
  const gateProp = toggleNode?.ifProp ?? undefined;
  const gapSlot = findLayeredSlot(ir, ["root"], "box-model.gap");
  const usesTheme = ir.tokenScopes.length > 0;
  const hasToggle = Boolean(collapseProp || expandProp || gateProp);

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (slots.usesColors) lines.push(`import androidx.compose.foundation.background`);
  if (slots.borderColorSlot) lines.push(`import androidx.compose.foundation.border`);
  lines.push(`import androidx.compose.foundation.clickable`);
  if (slots.minHeightSlot) lines.push(`import androidx.compose.foundation.layout.height`);
  lines.push(`import androidx.compose.foundation.layout.Arrangement`);
  lines.push(`import androidx.compose.foundation.layout.Column`);
  lines.push(`import androidx.compose.foundation.text.BasicText`);
  if (slots.anyPaddingSlot) lines.push(`import androidx.compose.foundation.layout.padding`);
  if (slots.needsClip) lines.push(`import androidx.compose.foundation.shape.RoundedCornerShape`);
  lines.push(`import androidx.compose.runtime.Composable`);
  lines.push(`import androidx.compose.runtime.getValue`);
  lines.push(`import androidx.compose.runtime.mutableStateOf`);
  lines.push(`import androidx.compose.runtime.remember`);
  lines.push(`import androidx.compose.runtime.setValue`);
  if (slots.fgSlot) lines.push(`import androidx.compose.runtime.CompositionLocalProvider`);
  lines.push(`import androidx.compose.ui.Modifier`);
  if (slots.needsClip) lines.push(`import androidx.compose.ui.draw.clip`);
  if (slots.usesColors) lines.push(`import androidx.compose.ui.graphics.Color`);
  if (slots.usesDims) lines.push(`import androidx.compose.ui.unit.dp`);
  if (hasToggle) {
    lines.push(`import androidx.compose.ui.semantics.Role`);
    lines.push(`import androidx.compose.ui.semantics.semantics`);
    lines.push(`import androidx.compose.ui.semantics.stateDescription`);
  }
  if (usesTheme) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    if (slots.usesColors || slots.borderColorSlot) lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    if (slots.radiusSlot || slots.anyPaddingSlot || slots.minHeightSlot || slots.borderWidthSlot) {
      lines.push(`import com.fullstackds.tokens.toFsdsDp`);
    }
  }
  if (slots.fgSlot) lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  lines.push(`    modifier: Modifier = Modifier,`);
  lines.push(`    ${valueProp}: Boolean? = null,`);
  lines.push(`    ${defaultValueProp}: Boolean = false,`);
  lines.push(`    ${changeProp}: ((Boolean) -> Unit)? = null,`);
  if (gateProp) {
    const gatePropDef = ir.styledProps.find((p) => p.safeName === gateProp);
    lines.push(`    ${gateProp}: Boolean = ${gatePropDef?.defaultExpr ?? "false"},`);
  }
  // Return whether this branch can produce null, using the same fact as the parameter.
  const textParam = (prop: string | undefined): boolean => {
    if (!prop) return true;
    const input = ir.styledProps.find((p) => p.safeName === prop);
    if (input?.required) {
      lines.push(`    ${prop}: String,`);
      return false;
    }
    const fallback = kotlinStringDefault(ir, input);
    lines.push(fallback ? `    ${prop}: String = ${fallback},` : `    ${prop}: String? = null,`);
    return !fallback;
  };
  const nullableCollapse = textParam(collapseProp);
  const nullableExpand = textParam(expandProp);
  lines.push(`    content: @Composable () -> Unit,`);
  lines.push(`) {`);
  lines.push(
    `    var uncontrolled${pascalCase(valueProp)} by remember { mutableStateOf(${defaultValueProp}) }`,
  );
  lines.push(
    `    val resolved${pascalCase(valueProp)} = ${valueProp} ?: uncontrolled${pascalCase(valueProp)}`,
  );
  if (usesTheme) {
    emitThemeHeader(lines, ir, "");
    const sides = emitChromeVals(lines, slots);
    if (gapSlot) {
      lines.push(`    val gap = layeredSlot(${JSON.stringify(gapSlot.name)})?.toFsdsDp() ?: 0.dp`);
    }
    lines.push(``);
    emitChromeModifier(lines, slots, sides);
    lines.push(``);
    lines.push(`    Column(`);
    lines.push(`        modifier = modifier.then(chromeModifier),`);
    lines.push(
      `        verticalArrangement = ${gapSlot ? "Arrangement.spacedBy(gap)" : "Arrangement.Top"},`,
    );
    lines.push(`    ) {`);
    if (slots.fgSlot) {
      // Content-color propagation (same contract as the static-content path):
      // the resolved foreground reaches the consumer's content region.
      lines.push(
        `        CompositionLocalProvider(LocalFsdsContentColor provides (contentColor ?: Color.Unspecified)) {`,
      );
      lines.push(`            content()`);
      lines.push(`        }`);
    } else {
      lines.push(`        content()`);
    }
    if (hasToggle) {
      const toggleBody = () => {
        lines.push(`            BasicText(`);
        const nullable = nullableCollapse || nullableExpand;
        lines.push(
          `                text = (if (resolved${pascalCase(valueProp)}) ${collapseProp ?? "null"} else ${expandProp ?? "null"})${nullable ? ' ?: ""' : ""},`,
        );
        lines.push(`                modifier = Modifier.clickable(`);
        lines.push(`                    role = Role.Button,`);
        lines.push(`                ) {`);
        lines.push(
          `                    if (${valueProp} == null) { uncontrolled${pascalCase(valueProp)} = !resolved${pascalCase(valueProp)} }`,
        );
        lines.push(`                    ${changeProp}?.invoke(!resolved${pascalCase(valueProp)})`);
        lines.push(`                }.semantics {`);
        lines.push(
          `                    stateDescription = if (resolved${pascalCase(valueProp)}) "expanded" else "collapsed"`,
        );
        lines.push(`                },`);
        lines.push(`            )`);
      };
      if (gateProp) {
        lines.push(`        if (${gateProp}) {`);
        toggleBody();
        lines.push(`        }`);
      } else {
        toggleBody();
      }
    }
    lines.push(`    }`);
  } else {
    lines.push(`    Column(modifier = modifier) { content() }`);
  }
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/** Progress/status indicator: a progressbar-role root (determinate bar from
 *  the 0-100 value prop, or circular when the contract declares a circular
 *  variant) or a status-role visual leaf (indeterminate spinner). */
export function isProgressIndicator(ir: ComponentIR): boolean {
  if (!ir.dom || ir.surface != null) return false;
  if (ir.behavior.normalizedChannels.length > 0) return false;
  const role = ir.root?.effectiveRole;
  if (role === "progressbar") return true;
  if (role === "status") {
    // A status-role indicator must BE a single animated mark: exactly one
    // child, that child a leaf, and its part declared `decoration` (Spinner's
    // aria-hidden `visual`). Skeleton is also role status but is a placeholder
    // — its single child is the `group`-role `stack` holding one row per
    // `lines`, so it stays on the static-content path.
    //
    // This used to test only `children.length === 0`, treating "has any dom
    // children" as the Spinner/Skeleton discriminator. That is a web-topology
    // proxy for a semantic distinction: realizing Skeleton's declared
    // stack/row/shape parts on the web silently reclassified it as a spinning
    // progress indicator here and dropped its `content` parameter.
    const kids = ir.dom.children ?? [];
    if (kids.length !== 1) return false;
    const only = kids[0]!;
    if ((only.children ?? []).length > 0) return false;
    const roleOfChild = ir.parts.find((part) => part.name === only.part)
      ?.details?.role;
    if (roleOfChild !== "decoration") return false;
    let childrenLeaves = 0;
    const walk = (node: NonNullable<ComponentIR["dom"]>): void => {
      if (node.tag === "children" && (node.children ?? []).length === 0) childrenLeaves += 1;
      (node.children ?? []).forEach(walk);
    };
    walk(ir.dom);
    return childrenLeaves === 0;
  }
  return false;
}

export function emitProgressIndicator(ir: ComponentIR): string {
  const name = ir.name;
  const segment = packageSegment(name);
  const slots = resolveStaticChrome(ir);
  const axes = collectVariantAxes(ir);
  const variantKeysKt = axes
    .map((a) => `"variant_" + ${kotlinParamName(a.propName)}.name.lowercase()`)
    .join(", ");
  const isBar = ir.root?.effectiveRole === "progressbar";
  const valueProp = conventionalProp(ir, "value");
  const labelProp = conventionalProp(ir, "label");
  const showValueProp = conventionalProp(ir, "showValue");
  const textColorSlot = findLayeredSlot(ir, ["root"], ".color.text.default");
  const trackColorSlot = findLayeredSlot(ir, ["root"], ".color.track.background");
  const fillSlot = findLayeredSlotAny(ir, ["root"], [".color.fill.info", ".color.fill"]);
  const durationSlot = findLayeredSlot(ir, ["root"], ".motion.duration.indeterminate");
  const sizeAxis = axes.find((a) => a.propName === "size");
  const thicknessAxis = axes.find((a) => a.propName === "thickness");
  const variantAxis = axes.find((a) => a.propName === "variant");
  const intentAxis = axes.find((a) => a.propName === "intent");
  const usesTheme = ir.tokenScopes.length > 0;

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (slots.usesColors) lines.push(`import androidx.compose.foundation.background`);
  if (slots.borderColorSlot) lines.push(`import androidx.compose.foundation.border`);
  if (slots.minHeightSlot) lines.push(`import androidx.compose.foundation.layout.height`);
  if (slots.anyPaddingSlot) lines.push(`import androidx.compose.foundation.layout.padding`);
  if (slots.needsClip) lines.push(`import androidx.compose.foundation.shape.RoundedCornerShape`);
  lines.push(`import androidx.compose.runtime.Composable`);
  if (textColorSlot) lines.push(`import androidx.compose.runtime.CompositionLocalProvider`);
  lines.push(`import androidx.compose.ui.Modifier`);
  if (slots.needsClip) lines.push(`import androidx.compose.ui.draw.clip`);
  // Color is always referenced (the substrate call carries ledgered fallback
  // constants), and toFsdsColor whenever any color slot resolves.
  const usesProgressColors = Boolean(textColorSlot || trackColorSlot || fillSlot);
  lines.push(`import androidx.compose.ui.graphics.Color`);
  if (slots.usesDims) lines.push(`import androidx.compose.ui.unit.dp`);
  lines.push(`import com.fullstackds.components.progress.FsdsProgressIndicator`);
  if (usesTheme) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    if (slots.usesColors || usesProgressColors || slots.borderColorSlot) {
      lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    }
    if (slots.radiusSlot || slots.anyPaddingSlot || slots.minHeightSlot || slots.borderWidthSlot) {
      lines.push(`import com.fullstackds.tokens.toFsdsDp`);
    }
    if (durationSlot) lines.push(`import com.fullstackds.tokens.toFsdsMs`);
  }
  if (textColorSlot) lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  for (const axis of axes) {
    lines.push(
      `/** ${axis.propName} axis lowered from the contract's ${axis.propName} variant. */`,
    );
    lines.push(
      `enum class ${axis.enumName} { ${axis.values.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  lines.push(`    modifier: Modifier = Modifier,`);
  if (valueProp && isBar) lines.push(`    value: Float? = null,`);
  if (labelProp) lines.push(`    label: String? = null,`);
  if (showValueProp && isBar) lines.push(`    showValue: Boolean = false,`);
  for (const axis of axes) {
    lines.push(
      `    ${kotlinParamName(axis.propName)}: ${axis.enumName} = ${axis.enumName}.${kotlinEnumName(axis.defaultExpr)},`,
    );
  }
  if (isBar && showValueProp) lines.push(`    content: @Composable () -> Unit = {},`);
  lines.push(`) {`);
  if (usesTheme) {
    emitThemeHeader(lines, ir, variantKeysKt);
    const sides = emitChromeVals(lines, slots);
    if (textColorSlot) {
      lines.push(
        `    val textColor = layeredSlot(${JSON.stringify(textColorSlot.name)})?.toFsdsColor()`,
      );
    }
    if (trackColorSlot) {
      lines.push(
        `    val trackColor = layeredSlot(${JSON.stringify(trackColorSlot.name)})?.toFsdsColor()`,
      );
    }
    if (fillSlot && intentAxis) {
      emitAxisSlotLookup(lines, "fillColor", "progress.color.fill", intentAxis, "toFsdsColor");
    } else if (fillSlot) {
      lines.push(
        `    val fillColor = layeredSlot(${JSON.stringify(fillSlot.name)})?.toFsdsColor()`,
      );
    }
    if (durationSlot) {
      lines.push(
        `    val durationMs = layeredSlot(${JSON.stringify(durationSlot.name)})?.toFsdsMs() ?: 1200`,
      );
    }
    // The per-value dim lookups emit only when the component's scopes carry
    // the spinner size/thickness slots (Spinner does; Progress's size axis
    // has no dim slots — the substrate default applies instead).
    const hasSpinnerSizeSlots = ir.tokenScopes.some((s) =>
      s.values.some((v) => v.name.startsWith(PROGRESS_SIZE_PREFIX)),
    );
    const hasSpinnerThicknessSlots = ir.tokenScopes.some((s) =>
      s.values.some((v) => v.name.startsWith(PROGRESS_THICKNESS_PREFIX)),
    );
    if (sizeAxis && hasSpinnerSizeSlots) {
      emitAxisSlotLookup(lines, "spinnerSize", "spinner.size", sizeAxis, "toFsdsDp");
    }
    if (thicknessAxis && hasSpinnerThicknessSlots) {
      emitAxisSlotLookup(lines, "spinnerThickness", "spinner.thickness", thicknessAxis, "toFsdsDp");
    }
    lines.push(``);
    emitChromeModifier(lines, slots, sides);
    lines.push(``);
    lines.push(`    FsdsProgressIndicator(`);
    lines.push(
      `        progress = ${valueProp && isBar ? "value?.let { it / 100f }" : "null"},`,
    );
    lines.push(
      `        linear = ${isBar ? (variantAxis ? `${variantAxis.enumName}.Linear == ${kotlinParamName(variantAxis.propName)}` : "true") : "false"},`,
    );
    lines.push(
      `        size = ${hasSpinnerSizeSlots && sizeAxis ? "spinnerSize ?: 24.dp" : "24.dp"},`,
    );
    lines.push(
      `        strokeWidth = ${hasSpinnerThicknessSlots && thicknessAxis ? "spinnerThickness ?: 3.dp" : "4.dp"},`,
    );
    lines.push(
      `        trackColor = ${trackColorSlot ? "trackColor ?: Color(0xFFD0D0D0)" : "Color(0xFFD0D0D0)"},`,
    );
    lines.push(
      `        fillColor = ${fillSlot ? "fillColor ?: Color(0xFF0566FE)" : "Color(0xFF0566FE)"},`,
    );
    lines.push(`        durationMs = ${durationSlot ? "durationMs" : "1200"},`);
    lines.push(`        contentDescription = ${labelProp ? "label" : "null"},`);
    lines.push(`        modifier = modifier.then(chromeModifier),`);
    lines.push(`    )`);
    if (isBar && showValueProp) {
      lines.push(``);
      lines.push(`    if (showValue) {`);
      if (textColorSlot) {
        lines.push(
          `        CompositionLocalProvider(LocalFsdsContentColor provides (textColor ?: Color.Unspecified)) {`,
        );
        lines.push(`            content()`);
        lines.push(`        }`);
      } else {
        lines.push(`        content()`);
      }
      lines.push(`    }`);
    }
  } else {
    lines.push(`    FsdsProgressIndicator(`);
    lines.push(`        progress = null,`);
    lines.push(`        linear = false,`);
    lines.push(`        modifier = modifier,`);
    lines.push(`    )`);
  }
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/**
 * The bare-rule-leaf class (FEAT-COMPOSE-ADMISSION-SUBSTRATE-01): an hr
 * root with no children and no channels (Divider) — a separator whose
 * paint (color/thickness) and surface geometry resolve from the token
 * scopes, orientation from the contract's enum axis. Realized on the
 * foundation-only FsdsRule substrate.
 *
 * Named divergences (ledgered in docs/architecture/native-target-admission.md):
 *   - the `thickness`/`title` string props are omitted v1 (token slot
 *     drives thickness; the web's title attribute has no Compose analog
 *     short of a semantics description, which a bare rule does not carry);
 *   - `divider.spacing.margin` is unread — this class realizes the rule,
 *     not the surrounding layout rhythm (RN leaves it unread in styles too).
 */
export function emitBareRuleLeaf(ir: ComponentIR): string {
  const name = ir.name;
  const segment = packageSegment(name);
  const orientationValues = orientationEnumValues(ir);
  const hasDecorative = hasBooleanConventionalProp(ir, "decorative");
  const handled = new Set<string>(["orientation", "decorative", "thickness", "title"]);
  const stringProps = ir.styledProps.filter(
    (p) => p.propType.kind === "string" && !handled.has(p.name),
  );

  const colorSlot = findTokenSlot(ir, "root", ".color");
  const thicknessSlot = findTokenSlot(ir, "root", ".size.thickness");
  const minWidthSlot = findTokenSlot(ir, "root", "box-model.min-width");
  const minHeightSlot = findTokenSlot(ir, "root", "box-model.min-height");
  const paddingInlineStartSlot = findTokenSlot(ir, "root", "box-model.padding-inline-start");
  const paddingInlineEndSlot = findTokenSlot(ir, "root", "box-model.padding-inline-end");
  const paddingBlockStartSlot = findTokenSlot(ir, "root", "box-model.padding-block-start");
  const paddingBlockEndSlot = findTokenSlot(ir, "root", "box-model.padding-block-end");
  const anyColorSlot = Boolean(colorSlot);
  const anyDimSlot = Boolean(
    thicknessSlot || minWidthSlot || minHeightSlot || paddingInlineStartSlot ||
    paddingInlineEndSlot || paddingBlockStartSlot || paddingBlockEndSlot,
  );
  const consumesTokens = anyColorSlot || anyDimSlot;

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`import androidx.compose.foundation.layout.PaddingValues`);
  }
  lines.push(`import androidx.compose.runtime.Composable`);
  lines.push(`import androidx.compose.ui.Modifier`);
  lines.push(`import androidx.compose.ui.graphics.Color`);
  lines.push(`import androidx.compose.ui.unit.dp`);
  lines.push(`import com.fullstackds.components.rule.FsdsRule`);
  lines.push(`import com.fullstackds.components.rule.FsdsRuleOrientation`);
  lines.push(`import com.fullstackds.components.rule.FsdsRuleStyle`);
  if (consumesTokens) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    if (anyColorSlot) lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    if (anyDimSlot) lines.push(`import com.fullstackds.tokens.toFsdsDp`);
  }
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  if (orientationValues) {
    lines.push(
      `/** Orientation axis lowered from the contract's inline enum. */`,
    );
    lines.push(
      `enum class ${name}Orientation { ${orientationValues.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  lines.push(`    modifier: Modifier = Modifier,`);
  if (orientationValues) {
    lines.push(
      `    orientation: ${name}Orientation = ${name}Orientation.${kotlinEnumName(orientationValues[0]!)},`,
    );
  }
  if (hasDecorative) {
    lines.push(`    decorative: Boolean = false,`);
  }
  for (const prop of stringProps) {
    lines.push(`    ${prop.safeName}: String? = null,`);
  }
  lines.push(`) {`);
  if (consumesTokens) {
    lines.push(`    val fsdsTheme = LocalFsdsTheme.current`);
  }
  if (colorSlot) {
    lines.push(
      `    val ruleColor = fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(colorSlot.name)}))?.toFsdsColor() ?: Color(0xFFB8B8B8)`,
    );
  } else {
    lines.push(`    val ruleColor = Color(0xFFB8B8B8)`);
  }
  if (thicknessSlot) {
    lines.push(
      `    val ruleThickness = fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(thicknessSlot.name)}))?.toFsdsDp() ?: 1.dp`,
    );
  } else {
    lines.push(`    val ruleThickness = 1.dp`);
  }
  if (minWidthSlot || minHeightSlot) {
    lines.push(
      `    val ruleMinWidth = ${minWidthSlot ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(minWidthSlot.name)}))?.toFsdsDp() ?: 0.dp` : "0.dp"}`,
    );
    lines.push(
      `    val ruleMinHeight = ${minHeightSlot ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(minHeightSlot.name)}))?.toFsdsDp() ?: 0.dp` : "0.dp"}`,
    );
  }
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    const side = (slot: { name: string } | undefined) =>
      slot
        ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(slot.name)}))?.toFsdsDp() ?: 0.dp`
        : `0.dp`;
    lines.push(
      `    val rulePadding = PaddingValues(start = ${side(paddingInlineStartSlot)}, end = ${side(paddingInlineEndSlot)}, top = ${side(paddingBlockStartSlot)}, bottom = ${side(paddingBlockEndSlot)})`,
    );
  }
  lines.push(`    FsdsRule(`);
  if (orientationValues) {
    lines.push(`        orientation = when (orientation) {`);
    for (const value of orientationValues) {
      const target = value === "vertical" ? "Vertical" : "Horizontal";
      lines.push(
        `            ${name}Orientation.${kotlinEnumName(value)} -> FsdsRuleOrientation.${target}`,
      );
    }
    lines.push(`        },`);
  } else {
    lines.push(`        orientation = FsdsRuleOrientation.Horizontal,`);
  }
  lines.push(`        style = FsdsRuleStyle(`);
  lines.push(`            color = ruleColor,`);
  lines.push(`            thickness = ruleThickness,`);
  if (minWidthSlot || minHeightSlot) {
    lines.push(`            minWidth = ruleMinWidth,`);
    lines.push(`            minHeight = ruleMinHeight,`);
  }
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`            padding = rulePadding,`);
  }
  lines.push(`        ),`);
  lines.push(`        modifier = modifier,`);
  if (hasDecorative) {
    lines.push(`        decorative = decorative,`);
  }
  lines.push(`    )`);
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/**
 * The glyph-host class (FEAT-COMPOSE-GLYPH-ADMISSION-01): the dom carries
 * the iconGlyph fact, so the component is a registry lookup over the
 * shared glyph substrate. Size hints from the IR map the size prop to the
 * rendered frame with token-scope dims preferred (`icon.size.*` slots)
 * and the hint table as fallback; decorative-by-default comes from the
 * catalog semantics (clearAndSetSemantics — the accessibilityHidden
 * analog). Swift's twin emits the same facts.
 */
export function emitGlyphHost(ir: ComponentIR): string {
  const glyph = domGlyph(ir)!;
  const nameProp = glyph.namePropName;
  const sizeProp = glyph.sizePropName;
  const hints = glyph.sizeHints ?? {};
  const hintMembers = Object.keys(hints);
  const sizeType = ir.styledProps.find((p) => p.safeName === sizeProp)
    ?.typeRefs.find((ref) => ir.definedTypes[ref]);
  // Inline size unions (Icon has no named type) synthesize a local enum
  // from the hint keys — the Divider inline-enum precedent.
  const synthesizedSizeType = !sizeType && hintMembers.length > 0
    ? `${ir.name}Size`
    : null;
  const sizeTypeName = sizeType ?? synthesizedSizeType;
  const defaultSize = sizeProp
    ? ir.styledProps.find((p) => p.safeName === sizeProp)?.defaultExpr?.replace(/^["']|["']$/g, "") ?? hintMembers[0]
    : null;

  // Touch-surface box-model slots (RN consumes the same family).
  const minWidthSlot = findTokenSlot(ir, "root", "box-model.min-width");
  const minHeightSlot = findTokenSlot(ir, "root", "box-model.min-height");
  const paddingInlineStartSlot = findTokenSlot(ir, "root", "box-model.padding-inline-start");
  const paddingInlineEndSlot = findTokenSlot(ir, "root", "box-model.padding-inline-end");
  const paddingBlockStartSlot = findTokenSlot(ir, "root", "box-model.padding-block-start");
  const paddingBlockEndSlot = findTokenSlot(ir, "root", "box-model.padding-block-end");

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${ir.name}/${ir.name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${packageSegment(ir.name)}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`import androidx.compose.foundation.layout.PaddingValues`);
  }
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`import androidx.compose.foundation.layout.padding`);
  }
  if (minWidthSlot || minHeightSlot) {
    lines.push(`import androidx.compose.foundation.layout.requiredSizeIn`);
  }
  lines.push(`import androidx.compose.runtime.Composable`);
  lines.push(`import androidx.compose.ui.Modifier`);
  lines.push(`import androidx.compose.ui.semantics.clearAndSetSemantics`);
  lines.push(`import androidx.compose.ui.unit.dp`);
  lines.push(`import com.fullstackds.glyph.FsdsGlyphCatalog`);
  lines.push(`import com.fullstackds.glyph.FsdsGlyphIcon`);
  lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
  lines.push(`import com.fullstackds.tokens.toFsdsDp`);
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  if (synthesizedSizeType) {
    lines.push(`/** Size axis synthesized from the iconGlyph size hints. */`);
    lines.push(
      `enum class ${synthesizedSizeType} { ${hintMembers.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  lines.push(`@Composable`);
  lines.push(`fun ${ir.name}(`);
  lines.push(`    modifier: Modifier = Modifier,`);
  lines.push(`    ${nameProp}: String,`);
  if (sizeProp && sizeTypeName && defaultSize) {
    lines.push(
      `    ${sizeProp}: ${sizeTypeName} = ${sizeTypeName}.${kotlinEnumName(defaultSize)},`,
    );
  }
  lines.push(`) {`);
  lines.push(`    val fsdsTheme = LocalFsdsTheme.current`);
  // Frame dims per size member: the token scope when authored, the hint
  // table otherwise (the IR fact, never a hardcoded member).
  if (sizeProp && sizeTypeName && defaultSize) {
    lines.push(`    val glyphSize = when (${sizeProp}) {`);
    for (const member of hintMembers) {
      const slot = findTokenSlot(ir, "root", `icon.size.${member}`);
      lines.push(
        `        ${sizeTypeName}.${kotlinEnumName(member)} -> ${
          slot
            ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(slot.name)}))?.toFsdsDp() ?: ${hints[member]}.dp`
            : `${hints[member]}.dp`
        }`,
      );
    }
    lines.push(`    }`);
  } else {
    lines.push(`    val glyphSize = 24.dp`);
  }
  lines.push(`    val glyphModifier = modifier`);
  if (minWidthSlot || minHeightSlot) {
    lines.push(
      `        .requiredSizeIn(` +
        `minWidth = ${minWidthSlot ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(minWidthSlot.name)}))?.toFsdsDp() ?: 0.dp` : "0.dp"}, ` +
        `minHeight = ${minHeightSlot ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(minHeightSlot.name)}))?.toFsdsDp() ?: 0.dp` : "0.dp"})`,
    );
  }
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    const side = (slot: { name: string } | undefined) =>
      slot
        ? `fsdsTheme.resolve(${tokenConstName(ir)}["root"]?.get(${JSON.stringify(slot.name)}))?.toFsdsDp() ?: 0.dp`
        : `0.dp`;
    lines.push(
      `        .padding(PaddingValues(start = ${side(paddingInlineStartSlot)}, end = ${side(paddingInlineEndSlot)}, top = ${side(paddingBlockStartSlot)}, bottom = ${side(paddingBlockEndSlot)}))`,
    );
  }
  lines.push(`    FsdsGlyphIcon(`);
  lines.push(`        named = ${nameProp},`);
  lines.push(`        size = glyphSize,`);
  lines.push(`        tint = LocalFsdsContentColor.current,`);
  lines.push(`        modifier = glyphModifier.then(`);
  lines.push(`            // Decorative-by-default per catalog semantics: the glyph`);
  lines.push(`            // carries no semantics node unless the surface gives it one.`);
  lines.push(`            if (FsdsGlyphCatalog.decorativeDefaults.contains(${nameProp})) {`);
  lines.push(`                Modifier.clearAndSetSemantics { }`);
  lines.push(`            } else {`);
  lines.push(`                Modifier`);
  lines.push(`            },`);
  lines.push(`        ),`);
  lines.push(`    )`);
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}

/**
 * The icon-decorated-content class (FEAT-COMPOSE-GLYPH-ADMISSION-01): one
 * consumer content region beside an author-addressable icon — a ReactNode
 * icon prop lowers to a consumer composable region; a string icon prop
 * lowers to the glyph registry. Variant axes (Alert's intent/level,
 * AlertNotice's intent) layer the chrome: `variant_<axis>` scopes override
 * root, exactly as the static-content path layers.
 *
 * Named divergences (ledgered in docs/architecture/native-target-admission.md):
 *   - part-scoped text typography (`alert.text.size`/`weight`) is NOT
 *     claimed — the content region is a consumer composable, not styled
 *     text (RN styles it; this path does not);
 *   - border width has no slot in these contracts — 1.dp when a border
 *     color slot exists.
 */
export function emitIconDecoratedContent(ir: ComponentIR): string {
  const name = ir.name;
  const segment = packageSegment(name);
  const axes = Object.keys(ir.variants ?? {}).map((axis) => {
    const values = ir.variants[axis] ?? [];
    const prop = ir.styledProps.find((p) => p.safeName === axis);
    const defaultMember = prop?.defaultExpr?.replace(/^["']|["']$/g, "") ?? null;
    return {
      propName: prop?.safeName ?? axis,
      enumName: `${name}${pascalCase(axis)}`,
      values,
      defaultMember,
    };
  });
  // Nullable axes contribute a layer only when set — swift's
  // `intent: AlertIntent? = nil` twin. If-expressions, not `?.let {}`:
  // a mid-argument-list lambda does not parse inside listOfNotNull(...).
  const variantLayerExprs = axes.map(
    (a) =>
      `if (${kotlinParamName(a.propName)} != null) "variant_" + ${kotlinParamName(a.propName)}.name.lowercase() else null`,
  );

  const bgSlot = findLayeredSlotAny(ir, ["root"], [
    ".color.background.primary",
    ".color.background.default",
  ]);
  const fgSlot = findLayeredSlotAny(ir, ["root"], [
    ".color.foreground.primary",
    ".color.foreground.default",
  ]);
  const borderSlot = findLayeredSlotAny(ir, ["root"], [
    ".color.border.primary",
    ".color.border.default",
  ]);
  // Member-named role slots (AlertNotice carries
  // `alert-notice.color.background.info|success|warning|danger` — the
  // intent axis embedded in the slot NAME, root-scoped, not layered).
  // Those lower to a when(axis) over the name grammar — the progress
  // path's per-intent fill precedent; the member→slot mapping is derived
  // from the IR's scope facts, never hardcoded.
  const memberRoleEntries = (rolePrefix: string) => {
    const rootScope = ir.tokenScopes.find((s) => s.scope === "root");
    if (!rootScope) return [] as {
      axisProp: string;
      enumName: string;
      member: string;
      scopeKey: string;
      name: string;
    }[];
    const entries: {
      axisProp: string;
      enumName: string;
      member: string;
      scopeKey: string;
      name: string;
    }[] = [];
    const bound = new Set<string>();
    for (const axis of axes) {
      const unmatched: string[] = [];
      for (const member of axis.values) {
        const hit = rootScope.values.find(
          (v) => v.name.endsWith(`${rolePrefix}${member}`) && !bound.has(v.name),
        );
        if (hit) {
          entries.push({
            axisProp: axis.propName,
            enumName: axis.enumName,
            member,
            scopeKey: "root",
            name: hit.name,
          });
          bound.add(hit.name);
        } else {
          unmatched.push(member);
        }
      }
      // Member-name fallback: when a family slot's semantic name differs
      // from the axis member (error↔danger), the sole unassigned family
      // slot binds to the sole unmatched member — a deterministic family
      // closure, never a name table. Role-default names (`.primary`/
      // `.default`) are the family's base slot, not member slots.
      if (unmatched.length === 1) {
        const familySlots = rootScope.values.filter(
          (v) =>
            v.name.includes(rolePrefix) &&
            !v.name.endsWith(".primary") &&
            !v.name.endsWith(".default") &&
            !bound.has(v.name),
        );
        if (familySlots.length === 1) {
          entries.push({
            axisProp: axis.propName,
            enumName: axis.enumName,
            member: unmatched[0]!,
            scopeKey: "root",
            name: familySlots[0]!.name,
          });
          bound.add(familySlots[0]!.name);
        }
      }
    }
    return entries;
  };
  const bgVariantEntries = memberRoleEntries(".color.background.");
  const fgVariantEntries = memberRoleEntries(".color.foreground.");
  const borderVariantEntries = memberRoleEntries(".color.border.");
  /** A role val emitter: member-when when member-named slots exist, plain
   *  layered resolution otherwise. */
  const emitRoleVal = (
    valName: string,
    entries: ReturnType<typeof memberRoleEntries>,
    rootSlot: { name: string } | undefined,
  ) => {
    if (entries.length > 0) {
      const axisProp = entries[0]!.axisProp;
      lines.push(`    val ${valName} = when (${kotlinParamName(axisProp)}) {`);
      for (const entry of entries) {
        lines.push(
          `        ${entry.enumName}.${kotlinEnumName(entry.member)} -> fsdsTheme.resolve(${tokenConstName(ir)}[${JSON.stringify(entry.scopeKey)}]?.get(${JSON.stringify(entry.name)}))?.toFsdsColor()`,
        );
      }
      lines.push(
        `        else -> ${rootSlot ? `layeredSlot(${JSON.stringify(rootSlot.name)})?.toFsdsColor()` : "null"}`,
      );
      lines.push(`    }`);
    } else if (rootSlot) {
      lines.push(
        `    val ${valName} = layeredSlot(${JSON.stringify(rootSlot.name)})?.toFsdsColor()`,
      );
    }
  };
  const radiusSlot = findLayeredSlotAny(ir, ["root"], [
    ".size.radius",
    ".border.radius",
  ]);
  const gapSlot = findLayeredSlotAny(ir, ["root"], [".spacing.gap"]);
  const minWidthSlot = findTokenSlot(ir, "root", "box-model.min-width");
  const minHeightSlot = findTokenSlot(ir, "root", "box-model.min-height");
  const paddingInlineStartSlot = findTokenSlot(ir, "root", "box-model.padding-inline-start");
  const paddingInlineEndSlot = findTokenSlot(ir, "root", "box-model.padding-inline-end");
  const paddingBlockStartSlot = findTokenSlot(ir, "root", "box-model.padding-block-start");
  const paddingBlockEndSlot = findTokenSlot(ir, "root", "box-model.padding-block-end");
  const usesTheme = ir.tokenScopes.length > 0;

  const lines: string[] = [];
  lines.push(
    `// @generated by ds-codegen from components/${name}/${name}.contract.json — do not edit by hand.`,
  );
  lines.push(`package com.fullstackds.components.${segment}`);
  lines.push(``);
  lines.push(`// @generated:start imports`);
  if (borderSlot || bgSlot) lines.push(`import androidx.compose.foundation.background`);
  if (borderSlot) lines.push(`import androidx.compose.foundation.border`);
  lines.push(`import androidx.compose.foundation.layout.Arrangement`);
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`import androidx.compose.foundation.layout.PaddingValues`);
  }
  lines.push(`import androidx.compose.foundation.layout.Row`);
  lines.push(`import androidx.compose.foundation.layout.padding`);
  lines.push(`import androidx.compose.foundation.shape.RoundedCornerShape`);
  lines.push(`import androidx.compose.runtime.Composable`);
  lines.push(`import androidx.compose.runtime.CompositionLocalProvider`);
  lines.push(`import androidx.compose.ui.Modifier`);
  if (bgSlot || radiusSlot) lines.push(`import androidx.compose.ui.draw.clip`);
  lines.push(`import androidx.compose.ui.graphics.Color`);
  lines.push(`import androidx.compose.ui.unit.dp`);
  lines.push(`import com.fullstackds.tokens.LocalFsdsContentColor`);
  if (usesTheme) {
    lines.push(`import com.fullstackds.tokens.LocalFsdsTheme`);
    if (bgSlot || fgSlot || borderSlot) lines.push(`import com.fullstackds.tokens.toFsdsColor`);
    lines.push(`import com.fullstackds.tokens.toFsdsDp`);
  }
  for (const line of referenceImports(ir)) lines.push(line);
  lines.push(`// @generated:end`);
  lines.push(``);
  lines.push(`// @generated:start component`);
  for (const axis of axes) {
    lines.push(`/** Variant axis lowered from the contract's ${axis.enumName} type. */`);
    lines.push(
      `enum class ${axis.enumName} { ${axis.values.map(kotlinEnumName).join(", ")} }`,
    );
    lines.push(``);
  }
  lines.push(`@Composable`);
  lines.push(`fun ${name}(`);
  lines.push(`    modifier: Modifier = Modifier,`);
  for (const axis of axes) {
    lines.push(
      axis.defaultMember !== null
        ? `    ${kotlinParamName(axis.propName)}: ${axis.enumName} = ${axis.enumName}.${kotlinEnumName(axis.defaultMember)},`
        : `    ${kotlinParamName(axis.propName)}: ${axis.enumName}? = null,`,
    );
  }
  lines.push(`    icon: (@Composable () -> Unit)? = null,`);
  for (const ref of referenceNodes(ir, "trigger")) lines.push(...referenceParameterLines(ir, ref));
  lines.push(`    content: @Composable () -> Unit,`);
  lines.push(`) {`);
  if (usesTheme) {
    lines.push(`    val fsdsTheme = LocalFsdsTheme.current`);
    lines.push(`    fun layeredSlot(slotName: String): String? {`);
    lines.push(
      `        for (key in listOfNotNull(${[...variantLayerExprs, `"root"`].join(", ")})) {`,
    );
    lines.push(`            val def = ${tokenConstName(ir)}[key]?.get(slotName)`);
    lines.push(`            if (def != null) return fsdsTheme.resolve(def)`);
    lines.push(`        }`);
    lines.push(`        return null`);
    lines.push(`    }`);
    emitRoleVal("containerColor", bgVariantEntries, bgSlot);
    emitRoleVal("borderColor", borderVariantEntries, borderSlot);
    emitRoleVal("contentColor", fgVariantEntries, fgSlot);
    if (radiusSlot) {
      lines.push(
        `    val cornerRadius = layeredSlot(${JSON.stringify(radiusSlot.name)})?.toFsdsDp() ?: 0.dp`,
      );
    }
    if (gapSlot) {
      lines.push(
        `    val gap = layeredSlot(${JSON.stringify(gapSlot.name)})?.toFsdsDp() ?: 0.dp`,
      );
    }
    if (minWidthSlot || minHeightSlot) {
      lines.push(
        `    val minInlineWidth = ${minWidthSlot ? `layeredSlot(${JSON.stringify(minWidthSlot.name)})?.toFsdsDp() ?: 0.dp` : "0.dp"}`,
      );
      lines.push(
        `    val minBlockHeight = ${minHeightSlot ? `layeredSlot(${JSON.stringify(minHeightSlot.name)})?.toFsdsDp() ?: 0.dp` : "0.dp"}`,
      );
    }
    if (
      paddingInlineStartSlot || paddingInlineEndSlot ||
      paddingBlockStartSlot || paddingBlockEndSlot
    ) {
      const side = (slot: { name: string } | undefined) =>
        slot
          ? `layeredSlot(${JSON.stringify(slot.name)})?.toFsdsDp() ?: 0.dp`
          : `0.dp`;
      lines.push(
        `    val chromePadding = PaddingValues(start = ${side(paddingInlineStartSlot)}, end = ${side(paddingInlineEndSlot)}, top = ${side(paddingBlockStartSlot)}, bottom = ${side(paddingBlockEndSlot)})`,
      );
    }
    lines.push(``);
  }
  lines.push(`    val shape = RoundedCornerShape(${radiusSlot ? "cornerRadius" : "0.dp"})`);
  lines.push(`    val chromeModifier = Modifier`);
  if (bgSlot || radiusSlot) {
    lines.push(`        .clip(shape)`);
  }
  if (bgSlot) {
    lines.push(
      `        .then(if (containerColor != null) Modifier.background(containerColor, shape) else Modifier)`,
    );
  }
  if (borderSlot) {
    lines.push(
      `        .then(if (borderColor != null) Modifier.border(1.dp, borderColor, shape) else Modifier)`,
    );
  }
  if (
    paddingInlineStartSlot || paddingInlineEndSlot ||
    paddingBlockStartSlot || paddingBlockEndSlot
  ) {
    lines.push(`        .padding(chromePadding)`);
  }
  lines.push(`    CompositionLocalProvider(`);
  lines.push(
    `        LocalFsdsContentColor provides (${fgSlot ? "contentColor ?: Color.Unspecified" : "Color.Unspecified"}),`,
  );
  lines.push(`    ) {`);
  lines.push(`        Row(`);
  lines.push(`            modifier.then(chromeModifier),`);
  lines.push(`            horizontalArrangement = Arrangement.spacedBy(${gapSlot ? "gap" : "0.dp"}),`);
  lines.push(`        ) {`);
  lines.push(`            icon?.invoke()`);
  lines.push(`            content()`);
  for (const ref of referenceNodes(ir, "trigger")) lines.push(...emitComponentReference(ir, ref, "            "));
  lines.push(`        }`);
  lines.push(`    }`);
  lines.push(`}`);
  lines.push(`// @generated:end`);
  lines.push(``);
  return lines.join("\n");
}
