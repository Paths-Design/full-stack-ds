/**
 * Unity anatomy walker (brief rules R1–R11).
 *
 * Lowers `ir.dom` — or, for parts-only contracts, a tree synthesized from
 * `ir.parts` — into UI Toolkit C#: one `[UxmlElement]` class for the
 * component root and one per `ir.compoundParts` entry. Element types, part
 * identity, insertion points, optional channel API, props and any behavior the
 * constructor attaches all derive from IR facts. Nothing here branches on a
 * component, part, channel or class name; the only name table is the
 * item-group option vocabulary, applied only when the ItemGroup behavior was
 * selected by fact.
 */
import { isRuleThicknessOverride } from "../native-emission-class.js";
import type { ComponentIR, DomNodeIR, PartIR, ResolvedPropIR } from "../../ir.js";
import { isGuardedActionChrome } from "../native-emission-class.js";
import { resolveAnchoredSurfacePolicy } from "../../semantics.js";
import { disabledProp, findNode, hasChannel, triggerParts, unityLowering, type UnityLowering } from "./behaviors.js";
import { projectComponent, type ComponentProjection, type ContentHost } from "./uss.js";
import { unityGlyphPlan, type UnityGlyphPlan } from "./glyph-plan.js";
import { nativeLoopVisualPlan } from "../native-loop-visual.js";
import { nativeFormPlan } from "../native-form-plan.js";
import { isOwnedProjectedCollectionCssBinding, projectedCollections } from "../../projected-collection.js";

const quote = (s: string): string => JSON.stringify(s);
export const pascal = (s: string): string => s.replace(/(^|[-_])([a-z])/g, (_, _sep: string, c: string) => c.toUpperCase());
export const identifier = (s: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) throw new Error(`UNITY_IDENTIFIER: ${s}`);
  return s;
};

/**
 * The native UI Toolkit button type, fully qualified. The generated action
 * root and the native trigger parts derive from it; once a `FullStackDS.Button`
 * element exists, an unqualified `Button` inside `namespace FullStackDS` would
 * resolve to the generated element instead, so every native reference names it
 * explicitly.
 */
const NATIVE_BUTTON = "UnityEngine.UIElements.Button";

/**
 * Item-group option vocabulary (R6). Source: support-boundary.json rules
 * `prop-item-group-options` and `prop-appearance` (both lowered). Applied
 * only when `unityLowering` selected ItemGroup; `knob` is the ItemGroup
 * property the prop drives (`appearance` is a class modifier only).
 */
export const ITEM_GROUP_OPTIONS: Readonly<Record<string, { kind: "string" | "boolean"; knob?: string }>> = {
  type: { kind: "string", knob: "SelectionType" },
  orientation: { kind: "string", knob: "Orientation" },
  activationMode: { kind: "string", knob: "ActivationMode" },
  appearance: { kind: "string" },
  collapsible: { kind: "boolean", knob: "Collapsible" },
  loop: { kind: "boolean", knob: "Loop" },
  unmountInactive: { kind: "boolean", knob: "UnmountInactive" },
};

/** Source: HTML element/attribute vocabulary as `DomNodeIR.tag` and
 * `DomNodeIR.bindings` carry it. Applies by tag/attribute, never by part. */
const INSERTION_TAG = "children";
const SLOT_TAG = "slot";
const BUTTON_TAG = "button";
const LABEL_TAG = "label";
const TEXT_LEAF_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "span", LABEL_TAG]);
const NATIVE_TEXTFIELD = "UnityEngine.UIElements.TextField";
const NATIVE_IMAGE = "UnityEngine.UIElements.Image";
/** Source: `ContractPartDetails.role` enum value naming the component root part. */
const ROOT_ROLE = "root";

type ElementType = string;

interface ElementPlan {
  /** C# accessor in the constructor; `this` for the class root. */
  ref: string;
  declaration: "self" | "property" | "private" | "local";
  type: ElementType;
  /** `name` and USS class (R2/R3); absent for anonymous nodes. */
  identity?: { name: string; className: string };
  /** Literal content (R5). */
  text?: string;
  /** R5b: declared string prop whose value this text leaf paints. */
  textBinding?: string;
  /** Prop/path identity before C# attribute names are flattened. */
  textSource?: string;
  /** Source-language fallback for a single projected message parameter. */
  messageText?: { template: string; placeholder: string; sourceProp?: string };
  /** Source facts used to reject ambiguous repeated behavior hosts. */
  node?: DomNodeIR;
  part?: string;
  children: ElementPlan[];
  /** The private composed-content host (R3), owned by its parent element. */
  insertion?: true;
  glyph?: true;
  refAttrs?: { prop: string; value: string }[];
}

interface ClassPlan {
  name: string;
  base: string;
  isRoot: boolean;
  part?: PartIR;
  root: ElementPlan;
  /** Accessor that becomes `contentContainer`; undefined keeps the default. */
  contentContainer?: string;
  /** Declared members, in document order (properties, fields). */
  members: ElementPlan[];
  locals: number;
}

interface Context {
  ir: ComponentIR;
  lowering: UnityLowering;
  compound: Map<string, PartIR>;
  triggers: Set<string>;
  prefix: string;
  /** USS projection facts the generated classes depend on (uss.ts). */
  projection: Pick<ComponentProjection, "carrierAxes" | "gapClasses">;
  /** Composed-content hosts planned so far (owner and host class names). */
  hosts: ContentHost[];
  glyph?: UnityGlyphPlan;
}

const isInsertion = (node: DomNodeIR): boolean => node.tag === INSERTION_TAG || (node.tag === SLOT_TAG && !node.slotName);
const isNamedSlot = (node: DomNodeIR): boolean => node.tag === SLOT_TAG && !!node.slotName;

/**
 * Whether a prop with this name is emitted as a root API member (channel props,
 * carried variant axes, the placement knob). A rendered part whose accessor
 * would take the same identifier is suffixed instead of colliding.
 */
function isEmittedApiName(ctx: Context, name: string): boolean {
  if (ctx.lowering.behavior === "Toast" && ctx.lowering.title !== undefined && name === ctx.lowering.title.name) return true;
  if (ctx.lowering.behavior === "Avatar" && name === ctx.lowering.initialsProp) return true;
  if (ctx.lowering.behavior === "Select" && name === ctx.lowering.optionsProp) return true;
  if (ctx.lowering.behavior === "Progress" && (name === ctx.lowering.valueProp || (ctx.lowering.value !== undefined && name === ctx.lowering.value.presenceProp))) return true;
  if (hasChannel(ctx.lowering) && [ctx.lowering.channel.valueProp, ctx.lowering.channel.defaultValueProp, ctx.lowering.channel.changeHandlerProp].includes(name)) return true;
  const prop = ctx.ir.styledProps.find(candidate => candidate.name === name);
  if (!prop || !ctx.ir.variants[name]) return false;
  const option = ctx.lowering.behavior === "ItemGroup" ? ITEM_GROUP_OPTIONS[name] : undefined;
  const placement = ctx.lowering.behavior === "AnchoredSurface" ? ctx.ir.surface?.positioning?.placementProp : undefined;
  return !!option || name === placement || ctx.projection.carrierAxes.has(name);
}

/** The generated attribute name for a projected object-path content leaf. */
function flattenedProjectionName(ctx: Context, prop: string, path: string[]): string {
  const base = identifier(pascal(prop) + path.map(segment => pascal(segment)).join(""));
  const taken = new Set(ctx.ir.styledProps.map(candidate => candidate.name));
  if (!taken.has(base)) return base;
  return identifier(`${base}Value`);
}

/** R1/R2: the element type of a rendered node. */
function elementType(ctx: Context, node: DomNodeIR): ElementType {
  if (node.iconGlyph !== undefined) return "GlyphElement";
  if (ctx.lowering.behavior === "TextInput" && node.part === ctx.lowering.control.name) return NATIVE_TEXTFIELD;
  if (ctx.lowering.behavior === "Toast" && ctx.lowering.title !== undefined && node.part === ctx.lowering.title.name) return "Label";
  if ((ctx.lowering.behavior === "Tree" || ctx.lowering.behavior === "ProjectedText") && node.content !== undefined && "kind" in node.content && node.content.kind === "prop" && node.children.length === 0) return "Label";
  if (node.componentRef !== undefined) return identifier(node.componentRef);
  if ((node.part && ctx.triggers.has(node.part)) || node.tag === BUTTON_TAG) return NATIVE_BUTTON;
  if (!node.children.length && TEXT_LEAF_TAGS.has(node.tag) && node.content !== undefined) return "Label";
  return "VisualElement";
}

/** R1: the base type of a compound sub-element class. */
function compoundBase(ctx: Context, part: PartIR, node: DomNodeIR | undefined): string {
  if (ctx.triggers.has(part.name) || (node?.tag ?? part.nativeTag) === BUTTON_TAG) return NATIVE_BUTTON;
  const content = ctx.ir.surface?.content;
  if (content && content.part.name === part.name && content.interactive) return "ScrollView";
  return "VisualElement";
}

/** R5: guards and iteration are pending P4, except the presence guard the IR
 * synthesizes on the content part, which the selected behavior realises. */
function assertRenderable(ctx: Context, node: DomNodeIR): void {
  const where = `${ctx.ir.name}${node.part ? ` part ${node.part}` : ` <${node.tag || node.componentRef}>`}`;
  if (node.iteration) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${where} declares iteration (pending P4)`);
  const interaction = ctx.ir.interaction;
  const presenceGuard = interaction && interaction.presence === "unmount" && node.part === interaction.content.name &&
    node.ifProp === interaction.channel.valueProp && !node.ifNegated && !node.ifSlot;
  const progressGuard = ctx.lowering.behavior === "Progress" && ctx.lowering.value !== undefined &&
    node.part === ctx.lowering.value.part.name && node.ifProp === ctx.lowering.value.presenceProp && !node.ifNegated && !node.ifSlot;
  const toastTitleGuard = ctx.lowering.behavior === "Toast" && ctx.lowering.title !== undefined &&
    node.part === ctx.lowering.title.name && node.ifProp !== undefined && node.content !== undefined &&
    "kind" in node.content && node.content.kind === "prop" && node.content.prop === node.ifProp;
  const treeGuard = ctx.lowering.behavior === "Tree" && node.ifProp === ctx.lowering.hrefProp;
  const selectGuard = ctx.lowering.behavior === "Select" && node.ifProp === ctx.lowering.openChannel.valueProp;
  const expansionGuard = ctx.lowering.behavior === "Expansion" && ctx.lowering.guardProp !== undefined && node.ifProp === ctx.lowering.guardProp;
  const avatarGuard = ctx.lowering.behavior === "Avatar" &&
    ((node.componentRef !== undefined && node.ifProp !== undefined) ||
      (node.content !== undefined && "kind" in node.content && node.content.kind === "prop" && node.ifProp === node.content.prop)) && !node.ifNegated;
  const toastGuard = ctx.lowering.behavior === "Toast" && !node.ifNegated &&
    ((node.part === ctx.lowering.content.name && node.ifProp === ctx.lowering.channel.valueProp) ||
      toastTitleGuard || (node.ifSlot !== undefined && node.ifProp === undefined));
  const modalGuard = ctx.lowering.behavior === "Modal" &&
    ((ctx.lowering.overlay !== undefined && node.part === ctx.lowering.overlay.name) ||
      (ctx.lowering.dismissibleProp !== undefined && node.part === ctx.lowering.trigger.name)) &&
    node.ifProp === (node.part === ctx.lowering.overlay?.name ? ctx.lowering.channel.valueProp : ctx.lowering.dismissibleProp) && !node.ifNegated && !node.ifSlot;
  if ((node.ifProp || node.ifSlot) && !presenceGuard && !progressGuard && !modalGuard && !toastGuard && ctx.lowering.behavior !== "Slots" && !avatarGuard && !treeGuard && !selectGuard && !expansionGuard) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${where} declares a conditional guard (pending P4)`);
}

/**
 * R1: chrome a native action control does not realise — the guarded loading
 * decoration is a conditional componentRef (pending P4) — is omitted rather
 * than rendered from a fact the lowering does not carry; the support boundary
 * classifies those leaves refused.
 */
function isOmittedActionChrome(ctx: Context, node: DomNodeIR): boolean {
  const { lowering } = ctx;
  return lowering.behavior === "Action" && lowering.loading !== undefined &&
    node.ifProp === lowering.loading && node.componentRef !== undefined;
}

/** Whether a subtree contains an iteration node; a passive root cannot lower
 * iteration, so the topmost such subtree is omitted by fact. */
function containsIteration(node: DomNodeIR): boolean {
  return node.iteration !== undefined || node.children.some(containsIteration);
}

/**
 * R1/R2: a passive root cannot materialise chrome, composed instances,
 * iteration or content transforms. Five shapes are omitted by fact: a
 * decoration whose content is a dynamic node prop (IR `nodeKind:
 * "node-ref"`), a guarded action chrome — a native button or componentRef
 * element carrying an event binding — whose presence prop is a declared prop,
 * a decoration-role component instance, any subtree containing iteration, and
 * a node whose content is a content transform. The boundary refuses each
 * omitted subtree; selection is by prop kind, binding, part-role and content
 * facts, never by component or part name.
 */
function isOmittedPassiveDecoration(ir: ComponentIR, lowering: UnityLowering, node: DomNodeIR): boolean {
  if (lowering.behavior !== "Passive") return false;
  if (containsIteration(node)) return true;
  // A content transform (no binding discriminator) has no static projection.
  if (node.content !== undefined && !("kind" in node.content)) return true;
  const role = node.part === undefined ? undefined : ir.parts.find(part => part.name === node.part)?.details?.role;
  if (node.componentRef !== undefined && role === "decoration") return true;
  if (node.ifProp === undefined) return false;
  const prop = ir.styledProps.find(candidate => candidate.name === node.ifProp);
  if (!prop) return false;
  if (prop.nodeKind === "node-ref") {
    return node.content !== undefined && "kind" in node.content && node.content.kind === "prop" && node.content.prop === node.ifProp;
  }
  return isGuardedActionChrome(ir, node);
}

/** Whether a declared prop narrows to a string: an inline narrowed type or a
 * deferred reference to one. Only a string content binding has a text surface. */
function isStringProp(prop: ResolvedPropIR): boolean {
  return prop.propType.kind === "string" || (prop.propType.kind === "fallback" && prop.propType.raw === "string");
}

/** A decoration whose content is a dynamic node prop has no static
 * projection; every lowering omits it (the node-content prop stays pending). */
function isOmittedNodeContentDecoration(ir: ComponentIR, node: DomNodeIR): boolean {
  const content = node.content;
  if (content === undefined || !("kind" in content) || content.kind !== "prop") return false;
  const prop = ir.styledProps.find(candidate => candidate.name === content.prop);
  return prop?.nodeKind === "node-ref";
}

function literalContent(node: DomNodeIR): string | undefined {
  const content = node.content;
  return content && "kind" in content && content.kind === "literal" ? content.value : undefined;
}

function identityFor(ctx: Context, part: string): { name: string; className: string } {
  return { name: part, className: `${ctx.prefix}__${part}` };
}

/** R3: a private `children` host at the current position becomes the
 * class's contentContainer; a class has at most one insertion point. */
function insertionHost(ctx: Context, cls: ClassPlan, parent: ElementPlan, holes: { count: number }): void {
  if (++holes.count > 1) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} ${cls.name} declares more than one children insertion point`);
  const host: ElementPlan = { ref: INSERTION_TAG, declaration: "private", type: "VisualElement", identity: identityFor(ctx, INSERTION_TAG), children: [], insertion: true };
  if (parent.identity) ctx.hosts.push({ owner: parent.identity.className, host: host.identity!.className });
  parent.children.push(host);
  cls.members.push(host);
  cls.contentContainer = host.ref;
}

function walkChildren(ctx: Context, cls: ClassPlan, parent: ElementPlan, nodes: DomNodeIR[], holes: { count: number }): void {
  // A disclosure's content part, and every part inside a modal's content
  // panel, is owned by the attached behavior, so it renders in the root class
  // rather than being composed as a sub-element class.
  const behaviorContent = ctx.lowering.behavior === "Disclosure" ? ctx.lowering.content.name : undefined;
  const ownedParts = new Set<string>();
  if (ctx.lowering.behavior === "Modal") {
    const contentNode = findNode(ctx.ir.dom, ctx.lowering.content.name);
    const collect = (node: DomNodeIR | undefined): void => {
      if (!node) return;
      if (node.part !== undefined) ownedParts.add(node.part);
      node.children.forEach(collect);
    };
    collect(contentNode);
  }
  const isCompound = (node: DomNodeIR): boolean => ctx.lowering.behavior !== "TextInput" && ctx.lowering.behavior !== "Toast" && ctx.lowering.behavior !== "Slots" && ctx.lowering.behavior !== "Coachmark" && ctx.lowering.behavior !== "Tree" && ctx.lowering.behavior !== "ProjectedText" && ctx.lowering.behavior !== "Otp" && ctx.lowering.behavior !== "Select" && ctx.lowering.behavior !== "Expansion" && !!node.part && ctx.compound.has(node.part) && node.part !== behaviorContent && !ownedParts.has(node.part);
  // R4: compound nodes are composed by the consumer. When a rendered sibling
  // follows the first of them, composed content keeps document order through
  // an insertion host at that position; otherwise the default contentContainer
  // (after every generated child) already preserves it.
  const rendered = (node: DomNodeIR): boolean => !isCompound(node) && !isInsertion(node);
  const firstCompound = nodes.findIndex(isCompound);
  const lastCompound = nodes.map(isCompound).lastIndexOf(true);
  // One composed position cannot keep compound parts on both sides of a
  // rendered sibling in document order.
  if (nodes.some((node, index) => rendered(node) && index > firstCompound && index < lastCompound)) {
    throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} ${cls.name} interleaves compound parts around a rendered sibling (pending P4)`);
  }
  const composedHost = firstCompound >= 0 && nodes.slice(firstCompound + 1).some(rendered);
  for (const [index, node] of nodes.entries()) {
    if (ctx.lowering.behavior === "Tree" && (node.iconGlyph !== undefined || node.children.some(child => child.iconGlyph !== undefined))) continue;
    if ((ctx.lowering.behavior === "Coachmark" || ctx.lowering.behavior === "PageStrip" || ctx.lowering.behavior === "Otp" || ctx.lowering.behavior === "ChoiceGroup" || ctx.lowering.behavior === "Select") && node.iteration !== undefined) continue;
    if (ctx.lowering.behavior === "Select" && node.ifProp !== undefined && node.ifProp !== ctx.lowering.openChannel.valueProp) continue;
    if (isOmittedActionChrome(ctx, node)) continue;
    if (isOmittedNodeContentDecoration(ctx.ir, node)) continue;
    if (isOmittedPassiveDecoration(ctx.ir, ctx.lowering, node)) continue;
    if (isCompound(node)) {
      if (composedHost && index === firstCompound) insertionHost(ctx, cls, parent, holes);
      continue;
    }
    const composed = ctx.lowering.behavior === "ComposedAction"
      ? ctx.lowering.triggers.find(trigger => trigger.part.name === node.part)
      : undefined;
    if (composed !== undefined) {
      if (node.componentRef === undefined) throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} composed trigger ${node.part} carries no component reference`);
      // The referenced component's own styling attributes are not composed; the
      // boundary refuses them. A11y/form bindings are DOM metadata, and only the
      // disabled binding is adapted onto the generated root's enabled state.
      if (Object.keys(node.propertyBindings).length) throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} composed ${node.componentRef} carries DOM property bindings`);
      for (const event of Object.keys(node.events)) if (event !== "click") throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} composed ${node.componentRef} carries event ${event}`);
      if (node.ifProp !== undefined && node.ifProp !== composed.guardProp) throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} composed ${node.componentRef} declares an unowned guard`);
      const element: ElementPlan = { ref: identifier(pascal(node.part!)), declaration: "property", type: NATIVE_BUTTON, identity: identityFor(ctx, node.part!), part: node.part!, children: [] };
      parent.children.push(element);
      cls.members.push(element);
      walkChildren(ctx, cls, element, node.children.filter(child => !isOmittedNodeContentDecoration(ctx.ir, child)), holes);
      continue;
    }
    assertRenderable(ctx, node);
    if (isInsertion(node)) {
      if (nodes.length === 1) {
        if (++holes.count > 1) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} ${cls.name} declares more than one children insertion point`);
        if (parent.ref !== "this") cls.contentContainer = parent.ref;
        continue;
      }
      insertionHost(ctx, cls, parent, holes);
      continue;
    }
    if (isNamedSlot(node)) {
      const slot = node.slotName!;
      const host: ElementPlan = { ref: `${identifier(pascal(slot))}Slot`, declaration: "property", type: "VisualElement", identity: identityFor(ctx, node.part ?? slot), part: node.part, children: [] };
      parent.children.push(host);
      cls.members.push(host);
      continue;
    }
    // Unity hosts caller-provided value content. The web formatter has no
    // native callback, so its guarded value part remains the insertion host.
    const formattedValue = node.content && "kind" in node.content && node.content.kind === "prop"
      ? node.content.format : undefined;
    const nativeType = elementType(ctx, node);
    if (formattedValue && (nativeType !== "Label" || node.activation || Object.keys(node.events).length ||
        ctx.lowering.behavior !== "Progress" || !ctx.lowering.value ||
        node.part !== ctx.lowering.value.part.name || formattedValue.valueProp !== ctx.lowering.valueProp ||
        formattedValue.maximum !== ctx.lowering.max || node.children.length || node.componentRef !== undefined)) {
      throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} formatted value must match the value fill`);
    }
    const type = formattedValue ? "VisualElement" : nativeType;
    const avatarImage = ctx.lowering.behavior === "Avatar" && node.componentRef !== undefined && node.part !== undefined;
    if (node.componentRef !== undefined &&
        (Object.keys(node.events).length || node.children.length ||
         Object.keys(node.propertyBindings).length || node.componentInstance?.attrs.some(attr => attr.kind !== "prop")))
      throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} ${node.componentRef} carries unlowered bindings, events or children`);
    if (!avatarImage && node.componentRef !== undefined &&
        (Object.keys(node.bindings).length || Object.keys(node.propertyBindings).length))
      throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} ${node.componentRef} carries unlowered bindings, events or children`);
    if (avatarImage && Object.keys(node.bindings).some(attribute => attribute !== "src" && attribute !== "alt"))
      throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} ${node.componentRef} carries an unlowered binding`);
    const text = literalContent(node);
    if (text !== undefined && type === "VisualElement") throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} <${node.tag}> carries literal content but lowers to no text element`);
    // R5b: a text leaf bound to a declared string prop paints the generated
    // string attribute through its Label. The root class exposes the property;
    // the walker asserts the prop exists and is a string so no binding is
    // silently dropped. The passive lowering already omits such nodes.
    const contentBinding = node.content !== undefined && "kind" in node.content &&
      node.content.kind === "prop" && !node.content.format && !node.content.path?.length ? node.content.prop : undefined;
    const projected = ctx.lowering.behavior === "ProjectedText" && node.content !== undefined && "kind" in node.content &&
      node.content.kind === "prop" && (node.content.path?.length ?? 0) > 0 ? node.content : undefined;
    const message = ctx.lowering.behavior === "ProjectedText" && node.content !== undefined && "kind" in node.content &&
      node.content.kind === "message" ? node.content : undefined;
    const messageParam = message?.params.length === 1 ? message.params[0] : undefined;
    const messageValue = messageParam?.value.kind === "prop" ? messageParam.value : undefined;
    const messageDefinition = message === undefined ? undefined : ctx.ir.messages.find(candidate => candidate.key === message.key);
    const messageOwner = messageValue === undefined ? undefined : ctx.ir.styledProps.find(prop => prop.name === messageValue.prop);
    if (message !== undefined && (messageValue === undefined || messageDefinition === undefined ||
        type !== "Label" || !node.part || node.children.length || messageOwner === undefined ||
        (!messageValue.path?.length && !isStringProp(messageOwner)))) {
      throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} message ${message.key} requires one declared prop parameter on a static text leaf`);
    }
    if (projected !== undefined) {
      const owner = ctx.ir.styledProps.find(candidate => candidate.name === projected.prop);
      if (!owner) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} projects an undeclared prop ${projected.prop}`);
      if (type !== "Label" || node.children.length) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} projected content ${projected.prop}.${projected.path!.join(".")} does not lower to a text leaf`);
    }
    if (contentBinding !== undefined) {
      if (ctx.lowering.behavior === "Passive") throw new Error(`UNITY_UNSUPPORTED_PASSIVE_ANATOMY: ${ctx.ir.name} ${node.part ?? node.tag} has unlowered authored facts`);
      const contentProp = ctx.ir.styledProps.find(candidate => candidate.name === contentBinding);
      if (!contentProp || !isStringProp(contentProp)) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} <${node.tag}> content prop ${contentBinding} is not a declared string prop`);
      if ((type !== "Label" && type !== NATIVE_BUTTON) || node.children.length) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} <${node.tag}> content prop ${contentBinding} does not lower to a text leaf`);
    }
    const element: ElementPlan = ctx.glyph?.node === node
      ? { ref: "glyphElement", declaration: "private", type: "GlyphElement", children: [], glyph: true }
      : node.part
      ? { ref: identifier(pascal(node.part)) + (isEmittedApiName(ctx, node.part) && (ctx.lowering.behavior === "Toast" || ctx.lowering.behavior === "TextInput" || !ctx.compound.has(node.part)) ? "Control" : ""), declaration: "property", type, identity: identityFor(ctx, node.part), part: node.part, children: [] }
      : { ref: `node${++cls.locals}`, declaration: "local", type, children: [] };
    element.node = node;
    if (formattedValue) {
      if (++holes.count > 1) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} ${cls.name} declares more than one children insertion point`);
      cls.contentContainer = element.ref;
    }
    if (text !== undefined) element.text = text;
    if (contentBinding !== undefined) {
      element.textBinding = contentBinding;
      element.textSource = JSON.stringify([contentBinding]);
    }
    if (contentBinding !== undefined && ctx.lowering.behavior === "ProjectedText" && element.ref === identifier(pascal(contentBinding))) {
      element.ref = identifier(`${pascal(contentBinding)}Control`);
    }
    if (projected !== undefined) {
      const flattened = flattenedProjectionName(ctx, projected.prop, projected.path!);
      element.textBinding = flattened;
      element.textSource = JSON.stringify([projected.prop, ...projected.path!]);
      if (element.ref === identifier(pascal(flattened))) element.ref = identifier(`${pascal(flattened)}Control`);
    }
    // Source fact: MessageIR fallback text and one prop/path parameter. Applies
    // by binding kind on static projection hosts; replace this fallback when a
    // Unity catalog backend supplies the same parameter/value API.
    if (messageValue !== undefined && messageDefinition !== undefined && messageParam !== undefined) {
      element.textBinding = messageValue.path?.length
        ? flattenedProjectionName(ctx, messageValue.prop, messageValue.path)
        : messageValue.prop;
      element.messageText = { sourceProp: messageDefinition.sourceProp, template: messageDefinition.defaultMessage, placeholder: `{${messageParam.name}}` };
      element.textSource = JSON.stringify([messageValue.prop, ...(messageValue.path ?? [])]);
      element.text = messageDefinition.defaultMessage.replaceAll(element.messageText.placeholder, "");
      if (element.ref === identifier(pascal(element.textBinding))) element.ref = identifier(`${element.ref}Control`);
    }
    if (node.componentRef !== undefined && !avatarImage) {
      const instance = node.componentInstance;
      if (instance && (instance.ref !== node.componentRef || !instance.targetGlyph))
        throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} ${node.componentRef} has no admitted glyph mount capability`);
      const attrs = instance?.attrs ?? Object.entries(node.attrs).map(([sourceAttr, value]) => ({ sourceAttr, targetProp: sourceAttr, value, kind: "prop" as const }));
      if (instance && attrs.some(attr => ![instance.targetGlyph!.namePropName, instance.targetGlyph!.sizePropName].includes(attr.targetProp)))
        throw new Error(`UNITY_UNSUPPORTED_REF: ${ctx.ir.name} ${node.componentRef} has a prop without a Unity glyph API`);
      element.refAttrs = attrs.map(attr => ({ prop: identifier(pascal(attr.targetProp ?? attr.sourceAttr)), value: attr.value }));
    }
    parent.children.push(element);
    if (element.declaration !== "local") cls.members.push(element);
    // A component instance owns its own anatomy; do not recurse into it.
    if (node.componentRef === undefined) walkChildren(ctx, cls, element, node.children, holes);
  }
}

function newClass(name: string, base: string, isRoot: boolean, identity: ElementPlan["identity"], part?: PartIR): ClassPlan {
  return { name, base, isRoot, part, root: { ref: "this", declaration: "self", type: "VisualElement", identity, children: [] }, members: [], locals: 0 };
}

function rootIdentity(ctx: Context, part: string | undefined): { name: string; className: string } {
  return part ? { name: part, className: ctx.prefix } : { name: "", className: ctx.prefix };
}

/** R1–R4, R9: the class plans for one component. */
function planClasses(ctx: Context): ClassPlan[] {
  const { ir } = ctx;
  const name = identifier(ir.name);
  const classes: ClassPlan[] = [];
  if (ir.dom) {
    assertRenderable(ctx, ir.dom);
    // A passive text host paints consumer string content itself; a generic
    // VisualElement has no text surface. Child elements remain composable.
    const sourceText = ctx.lowering.behavior === "TextSource";
    const passiveText = ctx.lowering.behavior === "Passive" &&
      ((TEXT_LEAF_TAGS.has(ir.dom.tag) && ir.dom.children.length === 1 && isInsertion(ir.dom.children[0]!)) || ctx.lowering.textProp !== undefined);
    // A boolean form control whose form-control part IS the root is the button
    // element itself (ToggleSwitch); it derives the native button so the shared
    // BooleanControl binds native activation, and exposes Trigger = this.
    const rootControl = ctx.lowering.behavior === "BooleanControl" && ctx.lowering.control.name === ir.dom.part && ir.dom.tag === BUTTON_TAG;
    const textInputRoot = ctx.lowering.behavior === "TextInput" && ctx.lowering.control.name === ir.dom.part;
    const mediaRoot = ctx.lowering.behavior === "Media";
    const root = newClass(name,
      ctx.lowering.behavior === "Action" || rootControl ? NATIVE_BUTTON : textInputRoot ? NATIVE_TEXTFIELD : mediaRoot ? NATIVE_IMAGE : passiveText || sourceText ? "TextElement" : "VisualElement",
      true, rootIdentity(ctx, ir.dom.part));
    // A native action control projects the consumer's children itself: the
    // contract's guarded loading chrome is omitted (pending P4) and a wrapper
    // that only holds the content region is flattened so the insertion point
    // is the control's own contentContainer.
    const action = ctx.lowering.behavior === "Action";
    const sequenceViewport = ctx.lowering.behavior === "Sequence" ? ctx.lowering.viewportPart : undefined;
    const children = ctx.lowering.behavior === "Transfer" || ctx.lowering.behavior === "PagedSet" || ctx.lowering.behavior === "DateGrid" || ctx.lowering.behavior === "Command" ? [] : ctx.lowering.behavior === "Sequence"
      ? ir.dom.children.filter(node => node.part === sequenceViewport)
      : action
      ? ir.dom.children
          .filter(node => !isOmittedActionChrome(ctx, node))
          .flatMap(node => node.children.length === 1 && isInsertion(node.children[0]!) ? node.children : [node])
      : ir.dom.children;
    walkChildren(ctx, root, root.root, children, { count: 0 });
    classes.push(root);
  } else {
    // R9: parts-only contract. The part declaring the root role is the class
    // itself (the first root-only part when none declares it); every other
    // non-compound part is a direct child in declared order.
    const rootPart = ir.parts.find(p => p.details?.role === ROOT_ROLE) ?? ir.parts.find(p => p.isRootOnly);
    const root = newClass(name, "VisualElement", true, rootIdentity(ctx, rootPart?.name));
    for (const part of ir.parts) {
      if (part === rootPart || ctx.compound.has(part.name)) continue;
      const type: ElementType = ctx.triggers.has(part.name) || part.nativeTag === BUTTON_TAG ? NATIVE_BUTTON : "VisualElement";
      const element: ElementPlan = { ref: identifier(pascal(part.name)), declaration: "property", type, identity: identityFor(ctx, part.name), part: part.name, children: [] };
      root.root.children.push(element);
      root.members.push(element);
    }
    classes.push(root);
  }
  for (const part of ir.compoundParts) {
    if (ctx.lowering.behavior === "TextInput" || ctx.lowering.behavior === "Toast" || ctx.lowering.behavior === "Slots" || ctx.lowering.behavior === "Coachmark") continue;
    if (ctx.lowering.behavior === "Tree" && part.name === ctx.lowering.listPart) continue;
    if (ctx.lowering.behavior === "ProjectedText" || ctx.lowering.behavior === "Otp" || ctx.lowering.behavior === "Select" || ctx.lowering.behavior === "Expansion" || ctx.lowering.behavior === "DateGrid" || ctx.lowering.behavior === "Command") continue;
    if (ctx.lowering.behavior === "Disclosure" && part.name === ctx.lowering.content.name) continue;
    if (ctx.lowering.behavior === "Modal" && findNode(ir.dom, ctx.lowering.content.name)?.part !== undefined && (() => {
      const contentNode = findNode(ir.dom, ctx.lowering.content.name);
      const contains = (node: DomNodeIR | undefined): boolean => {
        if (!node) return false;
        if (node.part === part.name) return true;
        return node.children.some(contains);
      };
      return contains(contentNode);
    })()) continue;
    const node = findNode(ir.dom, part.name);
    const cls = newClass(identifier(`${name}${pascal(part.name)}`), compoundBase(ctx, part, node), false, identityFor(ctx, part.name), part);
    if (node) {
      assertRenderable(ctx, node);
      walkChildren(ctx, cls, cls.root, node.children, { count: 0 });
    }
    classes.push(cls);
  }
  // A string content property named like another member (a trigger part named
  // for the same word) keeps the contract name on the property and suffixes the
  // element accessor, so both remain addressable in C#.
  for (const cls of classes) {
    for (const member of cls.members) {
      if (!member.textBinding) continue;
      const propName = identifier(pascal(member.textBinding));
      for (const other of cls.members) if (other !== member && other.ref === propName) other.ref = identifier(`${other.ref}Control`);
    }
    allocateRepeatedStaticMembers(ctx, cls);
  }
  return classes;
}

/**
 * Source fact: multiple static text nodes may share a semantic anatomy part.
 * Applies by `details.multiple` and host/binding facts, preserving the first
 * public accessor and every node's semantic name/class. Behavioral lowerings
 * resolve parts as singular refs and must refuse repetition until they carry
 * explicit instance addressing; they must never bind an arbitrary occurrence.
 */
function allocateRepeatedStaticMembers(ctx: Context, cls: ClassPlan): void {
  const byPart = new Map<string, ElementPlan[]>();
  for (const member of cls.members) {
    if (member.part === undefined) continue;
    const group = byPart.get(member.part) ?? [];
    group.push(member);
    byPart.set(member.part, group);
  }
  const taken = new Set([
    cls.name, ...cls.members.map(member => member.ref),
    ...ctx.ir.styledProps.map(prop => identifier(pascal(prop.name))),
    ...cls.members.flatMap(member => member.textBinding ? [identifier(pascal(member.textBinding))] : []),
  ]);
  for (const [partName, instances] of byPart) {
    if (instances.length < 2) continue;
    const part = ctx.ir.parts.find(candidate => candidate.name === partName);
    const staticHost = ctx.lowering.behavior === "Passive" || ctx.lowering.behavior === "ProjectedText";
    if (!staticHost || part?.details?.multiple !== true || part.details.interactive || part.details.focusable ||
        instances.some(instance => instance.type !== "Label" || instance.children.length || instance.node === undefined ||
          instance.node.componentRef !== undefined || Object.keys(instance.node.events).length ||
          Object.keys(instance.node.bindings).length || Object.keys(instance.node.propertyBindings).length)) {
      throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ctx.ir.name} repeated part ${partName} must declare multiple static text leaves on a static projection host`);
    }
    const base = instances[0]!.ref;
    let ordinal = 2;
    for (const instance of instances.slice(1)) {
      while (taken.has(`${base}${ordinal}`)) ordinal++;
      instance.ref = identifier(`${base}${ordinal++}`);
      taken.add(instance.ref);
    }
  }
}

const behaviorMember = { BooleanControl: "Control", TextInput: "Control", ItemGroup: "Group", AnchoredSurface: "Surface", Disclosure: "Disclosure", Progress: "Progress", Modal: "Surface", Toast: "Surface" } as const;

interface RootApi {
  members: string[];
  attach: string[];
  defaults: string[];
}

function defaultLiteral(ir: ComponentIR, prop: ResolvedPropIR, values?: string[]): string | undefined {
  if (prop.defaultExpr === undefined) return undefined;
  const value: unknown = JSON.parse(prop.defaultExpr);
  if (values && (typeof value !== "string" || !values.includes(value))) throw new Error(`UNITY_UNSUPPORTED_DEFAULT: ${ir.name}.${prop.name} default ${prop.defaultExpr} is not one of ${values.join(", ")}`);
  return typeof value === "string" ? quote(value) : String(value);
}

/** C# forbids a member that shares its enclosing type's name; a colliding
 * generated member takes a `Value` suffix (`Status.StatusValue`). The
 * realization check in factory.ts reads the same rule. */
export function classMemberName(className: string, base: string): string {
  const name = identifier(pascal(base));
  return name === className ? `${name}Value` : name;
}

/** R6: a variant-axis prop validated against the axis values. The root
 * modifier class follows `ir.classRecipe.valueModifiers` (`<base>--<value>`,
 * as on the web) and is the single record of the current value (runtime
 * `Variants`); a vocabulary knob follows it. */
function variantProperty(ctx: Context, prop: ResolvedPropIR, values: string[], knob: string | undefined): string {
  const name = classMemberName(ctx.ir.name, prop.name);
  const modifier = ctx.ir.classRecipe.valueModifiers.find(m => m.propName === prop.name);
  if (!modifier) throw new Error(`UNITY_UNSUPPORTED_VARIANT: ${ctx.ir.name}.${prop.name} is a variant axis without a class-recipe value modifier`);
  const base = quote(ctx.ir.classRecipe.base);
  if (modifier.valuePrefix) {
    // A colliding axis is disambiguated by the class recipe's prefix
    // (`<base>--<prop>-<value>`); the prefixed runtime helpers key that spelling.
    const valuePrefix = quote(modifier.valuePrefix);
    const args = `${base}, ${valuePrefix}, ${values.map(quote).join(", ")}`;
    return `        [UxmlAttribute] public string ${name} { get => Variants.GetAxis(this, ${args}); set { Variants.SetAxis(this, ${base}, ${valuePrefix}, value, ${values.map(quote).join(", ")});${knob ? ` ${knob} = value;` : ""} } }`;
  }
  const args = `${base}, ${values.map(quote).join(", ")}`;
  return `        [UxmlAttribute] public string ${name} { get => Variants.Get(this, ${args}); set { Variants.Set(this, ${base}, value, ${values.map(quote).join(", ")});${knob ? ` ${knob} = value;` : ""} } }`;
}

/** A passive host has no channel or behavior to attach. Only variant axes
 * with an actual USS carrier become public attributes. Admission must classify
 * every omitted prop as pending/refused; a lowered prop must pass the
 * emitted-property realization check in the boundary. */
function passiveRootApi(ctx: Context): RootApi {
  const members: string[] = [];
  const attach: string[] = ["Theme.AddStyleSheet(this);"];
  const defaults: string[] = [];
  const glyph = ctx.glyph;
  if (glyph) {
    const name = identifier(pascal(glyph.nameProp));
    members.push(`        [UxmlAttribute] public string ${name} { get => glyphElement.GlyphName; set => glyphElement.GlyphName = value; }`);
  }
  for (const prop of ctx.ir.styledProps) {
    const values = ctx.ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    if (glyph?.sizeProp === prop.name) {
      const name = identifier(pascal(prop.name));
      const args = values.map(quote).join(", ");
      const px = values.map(value => `value == ${quote(value)} ? ${glyph.sizeHints[value]}`).join(" : ");
      members.push(`        [UxmlAttribute] public string ${name} { get => Variants.Get(this, ${quote(ctx.ir.classRecipe.base)}, ${args}); set { Variants.Set(this, ${quote(ctx.ir.classRecipe.base)}, value, ${args}); glyphElement.PixelSize = ${px} : 0; } }`);
    } else members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ctx.ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  const passiveTextProp = ctx.lowering.behavior === "Passive" ? ctx.lowering.textProp : undefined;
  if (passiveTextProp !== undefined) {
    const name = identifier(pascal(passiveTextProp));
    members.push(`        [UxmlAttribute] public string ${name} { get => this.text; set => this.text = value ?? ""; }`);
    const prop = ctx.ir.styledProps.find(candidate => candidate.name === passiveTextProp);
    const literal = prop === undefined ? undefined : defaultLiteral(ctx.ir, prop);
    if (literal !== undefined && typeof literal === "string") defaults.push(`${name} = ${literal};`);
  }
  const form = nativeFormPlan(ctx.ir);
  if (form?.kind === "associated-label") {
    const target = identifier(pascal(form.targetProp));
    members.push(`        [UxmlAttribute] public string ${target} { get; set; }`);
    members.push("        public VisualElement AssociatedControl { get; set; }");
    attach.push(`RegisterCallback<ClickEvent>(_ => { var target = AssociatedControl ?? (string.IsNullOrEmpty(${target}) ? null : panel?.visualTree.Q<VisualElement>(${target})); if (target != null && target.enabledInHierarchy) target.Focus(); });`);
  }
  return { members, attach, defaults };
}

function assertPassiveAnatomy(ir: ComponentIR, node: DomNodeIR | undefined, glyph?: UnityGlyphPlan, omitted?: (node: DomNodeIR) => boolean, textProp?: string): void {
  if (!node || omitted?.(node)) return;
  // DOM-metadata bindings the passive lowering does not render: a11y
  // role/aria and DOM tab-order attributes, `data-*` attributes on any node, and the
  // root's field-association and citation attributes (htmlFor, form, cite). The admission boundary
  // classifies their leaves.
  // DOM rule metadata has no native API. The passive-rule boundary
  // withholds the title and the CSS override of the authored border token.
  // Keep unrelated, projected and redirected bindings fail-closed.
  const rule = node === ir.dom && node.tag === "hr";
  const unsupportedBindings = Object.entries(node.bindings).some(([attribute, binding]) => {
    if (rule && attribute === "title" && binding.kind === "prop" && binding.prop === attribute && !binding.path?.length) return false;
    if (attribute === "role" || attribute === "tabindex" || attribute.startsWith("aria-")) return false;
    if (/^data-[a-z][a-z0-9-]*$/.test(attribute)) return false;
    const rootMetadataBinding = node === ir.dom && (attribute === "htmlFor" || attribute === "form" || attribute === "cite");
    return !rootMetadataBinding;
  });
  const glyphNode = glyph?.node === node;
  // Static attributes are DOM metadata (role/aria/type/spellcheck and similar)
  // the passive lowering does not render; the admission boundary classifies
  // every static-attribute leaf.
  const unhandled = unsupportedBindings || Object.keys(node.propertyBindings).length || Object.keys(node.events).length ||
    node.componentRef !== undefined || (node.iconGlyph !== undefined && !glyphNode) || node.activation !== undefined || node.focusContainer === true ||
    !!node.keyboardActions?.length || node.keyboardPanel === true || node.keyboardAnchor === true ||
    (node.cssVarBindings.some(binding => !isOwnedProjectedCollectionCssBinding(node, binding)) &&
      !(rule && isRuleThicknessOverride(ir))) ||
    node.generatedIdSlug !== undefined || !!node.idRefAttrs.length || node.nativeTextChannel !== undefined || node.nativeRadioChannel !== undefined ||
    (node.content !== undefined && !(node === ir.dom && textProp !== undefined && "kind" in node.content && node.content.kind === "prop" && node.content.prop === textProp) &&
      (node === ir.dom || (node.part !== undefined && ir.compoundParts.some(part => part.name === node.part)) ||
      !("kind" in node.content && node.content.kind === "literal")));
  if (unhandled) throw new Error(`UNITY_UNSUPPORTED_PASSIVE_ANATOMY: ${ir.name} ${node.part ?? node.tag} has unlowered authored facts`);
  for (const child of node.children) assertPassiveAnatomy(ir, child, glyph, omitted, textProp);
}

/**
 * R6–R8: an action root's API. The native control owns activation; the DOM
 * click binding becomes a generated callback property invoked from the native
 * `clicked` event, the bound disabled prop drives SetEnabled, and carrier-
 * backed variant axes reuse the class-recipe modifier projection.
 */
function actionRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Action") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not an action lowering`);
  const members: string[] = [];
  const attach: string[] = ["Theme.AddStyleSheet(this);"];
  const defaults: string[] = [];
  const actionName = identifier(pascal(lowering.action));
  members.push(`        public Action ${actionName} { get; set; }`);
  attach.push(`clicked += () => ${actionName}?.Invoke();`);
  const disabled = disabledProp(ir);
  if (disabled !== undefined) {
    const name = identifier(pascal(disabled));
    members.push(`        [UxmlAttribute] public bool ${name} { get => !enabledSelf; set => SetEnabled(!value); }`);
  }
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6–R8 for the value-fill behavior: the numeric value is a generated float
 * attribute the runtime clamps and converts to the fill's native percentage
 * width; the presence-guarded label is shown/hidden from a generated boolean
 * attribute. Carrier-backed axes emit as modifier attributes, and nothing is
 * emitted for the callback/label props the boundary classifies pending.
 */
function progressRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Progress") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a progress lowering`);
  const root = classes[0]!;
  const members: string[] = [`        public ProgressControl ValueFill { get; }`];
  const attach: string[] = [];
  const defaults: string[] = [];
  const fill = root.members.find(m => m.part === lowering.fill.name);
  const value = lowering.value === undefined ? undefined : root.members.find(m => m.part === lowering.value!.part.name);
  if (!fill) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its value fill ${lowering.fill.name} outside the root class`);
  if (lowering.value !== undefined && !value) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its value label ${lowering.value.part.name} outside the root class`);
  attach.push(`ValueFill = ProgressControl.Attach(this, fill: ${fill.ref}, valueElement: ${value ? value.ref : "null"}, min: ${lowering.min}, max: ${lowering.max});`);
  members.push(`        [UxmlAttribute] public float Value { get => (float)ValueFill.Value; set => ValueFill.Value = value; }`);
  if (lowering.value !== undefined) {
    members.push(`        [UxmlAttribute] public bool ShowValue { get => ValueFill.ShowValue; set => ValueFill.ShowValue = value; }`);
  }
  for (const prop of ir.styledProps) {
    if (prop.name === lowering.valueProp || (lowering.value !== undefined && prop.name === lowering.value.presenceProp)) continue;
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6–R8 for composed action chrome: each trigger's click forwards to a
 * generated Action property, a guarded trigger's presence follows a generated
 * boolean flag, a declared disabled prop drives the root's enabled state, and
 * carrier-backed axes emit as modifier attributes. The referenced component's
 * own visuals are not composed, so no target props are forwarded.
 */
function composedActionRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "ComposedAction") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a composed action lowering`);
  const members: string[] = [];
  const attach: string[] = [];
  const defaults: string[] = [];
  const root = classes[0]!;
  const byPart = new Map(root.members.filter(member => member.part !== undefined).map(member => [member.part!, member]));
  for (const trigger of lowering.triggers) {
    const element = byPart.get(trigger.part.name);
    if (!element) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its composed trigger ${trigger.part.name} outside the root class`);
    const callback = identifier(pascal(trigger.callbackProp));
    members.push(`        public Action ${callback} { get; set; }`);
    attach.push(`${element.ref}.clicked += () => ${callback}?.Invoke();`);
    if (trigger.guardProp !== undefined) {
      const guard = identifier(pascal(trigger.guardProp));
      members.push(`        [UxmlAttribute] public bool ${guard} { get => ${element.ref}.style.display.value == DisplayStyle.Flex; set { ${element.ref}.style.display = value ? DisplayStyle.Flex : DisplayStyle.None; } }`);
      attach.push(`${guard} = false;`);
    }
  }
  if (lowering.disabledProp !== undefined) {
    const disabled = identifier(pascal(lowering.disabledProp));
    members.push(`        [UxmlAttribute] public bool ${disabled} { get => !enabledSelf; set => SetEnabled(!value); }`);
  }
  for (const prop of ir.styledProps) {
    if (prop.name === lowering.disabledProp) continue;
    if (lowering.triggers.some(trigger => trigger.guardProp === prop.name || trigger.callbackProp === prop.name)) continue;
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * Root API for the native text input: the generated class derives TextField and
 * the string value channel is exposed through TextControl (Value, Controlled,
 * ValueRequested, silent setter and request), the placeholder binding drives the
 * native text edition, and the disabled prop drives SetEnabled. HTML form/type/
 * validity facts are adjudicated by the boundary and never emitted here.
 */
function textInputRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "TextInput") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a text input lowering`);
  const members: string[] = ["        public TextControl Control { get; }"];
  const root = classes[0]!;
  const controlRef = lowering.control.name === ir.dom?.part
    ? "this"
    : root.members.find(member => member.part === lowering.control.name)?.ref;
  if (controlRef === undefined) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its text field ${lowering.control.name} outside the root class`);
  const attach: string[] = [`Control = TextControl.Attach(${controlRef});`];
  const defaults: string[] = [];
  const form = nativeFormPlan(ir);
  if (form?.kind === "text-input") attach.push("Theme.AddStyleSheet(this);");
  const channel = lowering.channel;
  members.push(`        [UxmlAttribute] public string ${identifier(pascal(channel.valueProp))} { get => Control.Value; set => Control.Value = value; }`);
  if (form?.kind === "text-input" && form.defaultValueProp) members.push(`        [UxmlAttribute] public string ${identifier(pascal(form.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  members.push(
    "        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }",
    "        public event Action<string> ValueRequested { add => Control.ValueRequested += value; remove => Control.ValueRequested -= value; }",
    // A root that is itself the native field hides the inherited setter. An override would recurse, because
    // TextControl forwards to the native setter of the same element.
    `        public ${controlRef === "this" ? "new " : ""}void SetValueWithoutNotify(string next) => Control.SetValueWithoutNotify(next);`,
    "        public void RequestValue(string next) => Control.RequestValue(next);",
  );
  if (lowering.placeholderProp !== undefined) {
    members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.placeholderProp))} { get => Control.Placeholder; set => Control.Placeholder = value; }`);
  }
  const disabled = disabledProp(ir);
  if (disabled !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(disabled))} { get => !enabledSelf; set => SetEnabled(!value); }`);
  if (form?.kind === "text-input" && form.invalidProp) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(form.invalidProp))} { get => ClassListContains(${quote(`${ir.classRecipe.base}--invalid`)}); set => EnableInClassList(${quote(`${ir.classRecipe.base}--invalid`)}, value); }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}


/**
 * R6-R8 for a slot-only container: no behavior class and no channel API (the
 * channel is context propagation for a consumer-supplied child control); only
 * the declared carrier axes become modifier properties.
 */
function slotsRootApi(ctx: Context): RootApi {
  const { ir } = ctx;
  const members: string[] = [];
  const defaults: string[] = [];
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach: [], defaults };
}

/**
 * R6-R8 for the inline coachmark scaffold: the numeric step channel becomes a
 * consumer-managed int attribute, the callback props become generated actions
 * wired to the native controls, string content props paint their text leaves and
 * the disabled binding drives the control it names. No runtime class attaches.
 */
function coachmarkRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Coachmark") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a coachmark lowering`);
  const root = classes[0]!;
  const members: string[] = [];
  const attach: string[] = [];
  const defaults: string[] = [];
  const channel = lowering.channel;
  members.push(`        [UxmlAttribute] public int ${identifier(pascal(channel.valueProp))} { get; set; }`);
  for (const callback of lowering.callbacks) {
    const part = root.members.find(member => member.part === callback.part);
    if (!part) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its coachmark control ${callback.part} outside the root class`);
    if (part.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its coachmark control ${callback.part} as no native button`);
    const name = identifier(pascal(callback.prop));
    members.push(`        public Action ${name} { get; set; }`);
    attach.push(`${part.ref}.clicked += () => ${name}?.Invoke();`);
  }
  if (lowering.disabled !== undefined) {
    const part = root.members.find(member => member.part === lowering.disabled!.part);
    if (!part) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its disabled coachmark control ${lowering.disabled.part} outside the root class`);
    const name = identifier(pascal(lowering.disabled.prop));
    members.push(`        [UxmlAttribute] public bool ${name} { get => !${part.ref}.enabledSelf; set => ${part.ref}.SetEnabled(!value); }`);
  }
  for (const member of root.members) {
    if (!member.textBinding) continue;
    const name = identifier(pascal(member.textBinding));
    members.push(`        [UxmlAttribute] public string ${name} { get => ${member.ref}.text; set { ${member.ref}.text = value ?? ""; } }`);
  }
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the anchor scaffold: LinkControl carries the destination metadata
 * (href/target/rel) as generated string attributes and raises an activation
 * request on click while the host is enabled; the size axis projects its
 * carrier classes. No navigation or visited state is realised.
 */
function anchorRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Anchor") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not an anchor lowering`);
  const members: string[] = ["        public LinkControl Control { get; }"];
  const attach: string[] = ["Control = LinkControl.Attach(this);"];
  const defaults: string[] = [];
  const attribute = (propName: string): string => {
    const name = identifier(pascal(propName));
    members.push(`        [UxmlAttribute] public string ${name} { get => Control.${name}; set => Control.${name} = value; }`);
    return name;
  };
  attribute(lowering.hrefProp);
  if (lowering.targetProp !== undefined) attribute(lowering.targetProp);
  if (lowering.relProp !== undefined) attribute(lowering.relProp);
  members.push("        public event Action<string> Activated { add => Control.Activated += value; remove => Control.Activated -= value; }");
  if (lowering.disabledProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.disabledProp))} { get => !enabledSelf; set => SetEnabled(!value); }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the native media element: ImageControl loads the declared source as
 * a Resources texture into the host's `image` property and the size/radius axes
 * project their carrier classes. No alt text, URL fetching or responsive source
 * selection is realised.
 */
function mediaRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Media") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a media lowering`);
  const members: string[] = ["        public ImageControl Control { get; }"];
  const attach: string[] = ["Control = ImageControl.Attach(this);"];
  const defaults: string[] = [];
  const name = identifier(pascal(lowering.srcProp));
  members.push(`        [UxmlAttribute] public string ${name} { get => Control.Src; set => Control.Src = value; }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the guarded media composition: AvatarControl receives the admitted
 * Image child and the initials label, owns both presence toggles, paints the
 * fallback text and loads the source through the Image child's own control; the
 * size axis projects its carrier classes. No name/priority/alt semantics.
 */
function avatarRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Avatar") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not an avatar lowering`);
  const root = classes[0]!;
  const image = root.members.find(member => member.part === lowering.imagePart);
  const initials = root.members.find(member => member.textBinding === lowering.initialsProp) ??
    root.members.find(member => member.part === ir.dom?.children.find(node => node.ifProp === lowering.initialsProp)?.part);
  if (!image) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders no avatar image child`);
  if (!initials) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders no initials fallback`);
  const members: string[] = ["        public AvatarControl Control { get; }"];
  const attach: string[] = [`Control = AvatarControl.Attach(this, image: ${image.ref}, initials: ${initials.ref});`];
  const defaults: string[] = [];
  members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.srcProp))} { get => Control.Src; set => Control.Src = value; }`);
  members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.initialsProp))} { get => Control.Initials; set => Control.Initials = value; }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  // A declared carrier axis without a matching designed prop (the avatar's size
  // vocabulary) still gets a generated attribute so the authored classes are
  // reachable from UXML and C#.
  for (const axis of ctx.projection.carrierAxes) {
    if (ir.styledProps.some(prop => prop.name === axis)) continue;
    const values = ir.variants[axis];
    if (!values) continue;
    const name = identifier(pascal(axis));
    const args = values.map(quote).join(", ");
    members.push(`        [UxmlAttribute] public string ${name} { get => Variants.Get(this, ${quote(ir.classRecipe.base)}, ${args}); set { Variants.Set(this, ${quote(ir.classRecipe.base)}, value, ${args}); } }`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the nested navigation scaffold: NavTreeControl owns the heading
 * link/label presence pair derived from the page link and paints both texts; the
 * link raises activation requests through LinkControl. The child list is the
 * class content container. Glyph composition and current-page state are omitted.
 */
function treeRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Tree") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a tree lowering`);
  const root = classes[0]!;
  const link = root.members.find(member => member.part === lowering.linkPart);
  const label = root.members.find(member => member.part === lowering.labelPart);
  const list = root.members.find(member => member.part === lowering.listPart);
  if (!link || link.type !== "Label") throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its heading link as no text leaf`);
  if (!label || label.type !== "Label") throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its heading label as no text leaf`);
  if (!list) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its child list outside the root class`);
  const members: string[] = [
    "        public NavTreeControl Control { get; }",
    "        public LinkControl Link => Control.Link;",
  ];
  const attach: string[] = [`Control = NavTreeControl.Attach(link: ${link.ref}, label: ${label.ref});`];
  const defaults: string[] = [];
  members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.hrefProp))} { get => Control.Href; set => Control.Href = value; }`);
  members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.labelProp))} { get => Control.Label; set => Control.Label = value; }`);
  return { members, attach, defaults };
}

/**
 * R6-R8 for a static projection host: every painted text leaf exposes a
 * generated string attribute that writes its label (direct string props and the
 * flattened object-path leaves alike), and the carrier axes project their
 * classes. Object props, ids and embeds are withheld.
 */
function projectedTextRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir } = ctx;
  const root = classes[0]!;
  const members: string[] = [];
  const defaults: string[] = [];
  const byBinding = new Map<string, ElementPlan[]>();
  for (const member of root.members) {
    if (!member.textBinding || member.declaration === "local") continue;
    const group = byBinding.get(member.textBinding) ?? [];
    if (group.some(other => other.textSource !== member.textSource)) {
      throw new Error(`UNITY_IDENTIFIER_COLLISION: ${ir.name} ${root.name} projects distinct content sources to ${pascal(member.textBinding)}`);
    }
    group.push(member);
    byBinding.set(member.textBinding, group);
  }
  const taken = new Set([root.name, ...root.members.map(member => member.ref), ...[...byBinding.keys(), ...ir.styledProps.map(prop => prop.name)].map(pascal)]);
  const templateSources = new Map<string, string[]>();
  let backingOrdinal = 0;
  for (const [binding, instances] of byBinding) {
    const name = identifier(pascal(binding));
    const formatted = instances.some(member => member.messageText !== undefined);
    let value = 'value ?? ""';
    let getter = `${instances[0]!.ref}.text`;
    let store = "";
    if (formatted) {
      let backing: string;
      do { backing = `textValue${++backingOrdinal}`; } while (taken.has(backing));
      taken.add(backing);
      members.push(`        private string ${backing} = "";`);
      getter = value = backing;
      store = `${backing} = value ?? ""; `;
    }
    const assignments = instances.map(member => {
      const message = member.messageText;
      if (!message) return `${member.ref}.text = ${value};`;
      const source = message.sourceProp;
      const template = source ? identifier(pascal(source)) : quote(message.template);
      if (source) {
        const targets = templateSources.get(template) ?? [];
        targets.push(`${member.ref}.text = ${template}.Replace(${quote(message.placeholder)}, ${value});`);
        templateSources.set(template, targets);
      }
      return `${member.ref}.text = ${template}.Replace(${quote(message.placeholder)}, ${value});`;
    }).join(" ");
    members.push(`        [UxmlAttribute] public string ${name} { get => ${getter}; set { ${store}${assignments} } }`);
    const prop = ir.styledProps.find(candidate => candidate.name === binding);
    if (prop !== undefined) {
      const literal = defaultLiteral(ir, prop);
      if (literal !== undefined && typeof literal === "string") defaults.push(`${name} = ${literal};`);
    }
  }
  for (const [template, updates] of templateSources) {
    const backing = `template${template}`;
    members.push(`        private string ${backing} = "";`);
    members.push(`        [UxmlAttribute] public string ${template} { get => ${backing}; set { ${backing} = value ?? ""; ${updates.join(" ")} } }`);
  }
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach: ["Theme.AddStyleSheet(this);"], defaults };
}

/**
 * R6-R8 for the numeric page strip: the runtime builds the item buttons from the
 * declared label list, so the class exposes the index/default-index/pages API and
 * the controlled/commit events instead of static item accessors; the
 * presentation/progress axes project their carrier classes. Current-position
 * styling and the accessible navigation label are withheld.
 */
function pageStripRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "PageStrip") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a page strip lowering`);
  const channel = lowering.channel;
  const members: string[] = [
    "        public PageStripControl Control { get; }",
    `        [UxmlAttribute] public int ${identifier(pascal(channel.valueProp))} { get => Control.Index; set => Control.Index = value; }`,
  ];
  const attach: string[] = [
    `Control = PageStripControl.Attach(this, prefix: ${quote(ctx.prefix!)}, itemPart: ${quote(lowering.itemPart)}, markerPart: ${quote(lowering.markerPart)}, fillPart: ${quote(lowering.fillPart)}, labelPart: ${quote(lowering.labelPart)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public int ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultIndex; set => Control.DefaultIndex = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public string[] Pages { get => Control.Pages; set => Control.Pages = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<int> PageRequested { get => Control.PageRequested; set => Control.PageRequested = value; }");
  members.push(`        public Action<int> ${identifier(pascal(changeHandler))} { get => Control.IndexChanged; set => Control.IndexChanged = value; }`);
  if (lowering.disabledProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.disabledProp))} { get => Control.Disabled; set => Control.Disabled = value; }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the OTP field group: the runtime builds one one-character text field
 * per declared position, so the class exposes the length/value/default-value/
 * disabled/read-only/mode API and the change/request/completion callbacks; the
 * accessible labels and describedby wiring are withheld.
 */
function otpRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Otp") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not an OTP lowering`);
  const root = classes[0]!;
  const group = root.members.find(member => member.part === lowering.groupPart);
  const fieldNode = ir.dom === undefined ? undefined : (() => {
    const find = (node: NonNullable<Context["ir"]["dom"]>): NonNullable<Context["ir"]["dom"]> | undefined =>
      node.iteration !== undefined ? node : node.children.map(find).find(Boolean);
    return find(ir.dom);
  })();
  if (!group) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders no OTP field group host`);
  if (fieldNode === undefined) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders no OTP field iteration`);
  const channel = lowering.channel;
  const members: string[] = [
    "        public OtpControl Control { get; }",
    `        [UxmlAttribute] public string ${identifier(pascal(channel.valueProp))} { get => Control.Value; set => Control.Value = value; }`,
  ];
  const attach: string[] = [
    `Control = OtpControl.Attach(group: ${group.ref}, prefix: ${quote(ctx.prefix!)}, fieldPart: ${quote(lowering.fieldPart)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<string> ${identifier(pascal(changeHandler))} { get => Control.ValueChanged; set => Control.ValueChanged = value; }`);
  members.push("        public Action<string> Completed { get => Control.Completed; set => Control.Completed = value; }");
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<string> ValueRequested { get => Control.ValueRequested; set => Control.ValueRequested = value; }");
  members.push(`        [UxmlAttribute] public int ${identifier(pascal(lowering.lengthProp))} { get => Control.Length; set => Control.Length = value; }`);
  if (lowering.disabledProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.disabledProp))} { get => Control.Disabled; set => Control.Disabled = value; }`);
  if (lowering.readOnlyProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.readOnlyProp))} { get => Control.ReadOnly; set => Control.ReadOnly = value; }`);
  if (lowering.modeProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.modeProp))} { get => Control.Mode; set => Control.Mode = value; }`);
  for (const prop of ir.styledProps) {
    const values = ir.variants[prop.name];
    if (!values || !ctx.projection.carrierAxes.has(prop.name)) continue;
    members.push(variantProperty(ctx, prop, values, undefined));
    const literal = defaultLiteral(ir, prop, values);
    if (literal !== undefined) defaults.push(`${identifier(pascal(prop.name))} = ${literal};`);
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the native choice group: a nested option type is generated from the
 * iteration bindings, the class exposes the options/value/controlled/request/
 * change API and the orientation carriers, and ChoiceGroupControl builds native
 * radio buttons from parallel leaf arrays. The authored internal item markup and
 * the data-state selector styling are not reproduced.
 */
function choiceGroupRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "ChoiceGroup") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a choice-group lowering`);
  const channel = lowering.channel;
  const optionType = identifier(lowering.itemType);
  const fieldRef = (role: string): string => {
    const field = lowering.fields.find(candidate => candidate.role === role);
    if (!field) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} option type declares no ${role} leaf`);
    return identifier(field.name);
  };
  const struct = [
    `        public readonly struct ${optionType}`,
    "        {",
    ...lowering.fields.map(field => `            public readonly ${field.type} ${identifier(field.name)};`),
    `            public ${optionType}(${lowering.fields.map(field => `${field.type} ${identifier(field.name).toLowerCase()}`).join(", ")})`,
    "            {",
    ...lowering.fields.map(field => `                this.${identifier(field.name)} = ${identifier(field.name).toLowerCase()};`),
    "            }",
    "        }",
  ];
  const members: string[] = [
    "        public ChoiceGroupControl Control { get; }",
    struct.join("\n"),
    `        [UxmlAttribute] public string ${identifier(pascal(channel.valueProp))} { get => Control.Value; set => Control.Value = value; }`,
  ];
  const attach: string[] = [
    `Control = ChoiceGroupControl.Attach(this, prefix: ${quote(ctx.prefix!)}, itemPart: ${quote(lowering.itemPart)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<string> ${identifier(pascal(changeHandler))} { get => Control.ValueChanged; set => Control.ValueChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<string> ValueRequested { get => Control.ValueRequested; set => Control.ValueRequested = value; }");
  const optionName = identifier(pascal(lowering.optionsProp));
  const disabledField = lowering.fields.find(field => field.role === "disabled");
  const descriptionField = lowering.fields.find(field => field.role === "description");
  const converted = (role: string, type: string): string => {
    const field = lowering.fields.find(candidate => candidate.role === role);
    if (!field) return `System.Array.Empty<${type}>()`;
    return `list.Length == 0 ? System.Array.Empty<${type}>() : System.Array.ConvertAll(list, option => option.${identifier(field.name)})`;
  };
  void disabledField;
  void descriptionField;
  void fieldRef;
  members.push(
    `        public ${optionType}[] ${optionName}`,
    "        {",
    `            get => Control.GetOptions<${optionType}>((value, label, description, disabled) => new ${optionType}(${lowering.fields.map(field => field.role === "value" ? "value" : field.role === "label" ? "label" : field.role === "description" ? "description" : field.role === "disabled" ? "disabled" : field.type === "bool" ? "false" : "\"\"").join(", ")}));`,
    "            set",
    "            {",
    `                var list = value ?? System.Array.Empty<${optionType}>();`,
    `                Control.SetOptions(${converted("value", "string")}, ${converted("label", "string")}, ${converted("description", "string")}, ${converted("disabled", "bool")});`,
    "            }",
    "        }",
  );
  if (lowering.orientationProp !== undefined) {
    const prop = ir.styledProps.find(candidate => candidate.name === lowering.orientationProp);
    const values = ir.variants[lowering.orientationProp];
    if (prop !== undefined && values !== undefined) {
      members.push(variantProperty(ctx, prop, values, undefined));
      const literal = defaultLiteral(ir, prop, values);
      if (literal !== undefined) defaults.push(`${identifier(pascal(lowering.orientationProp))} = ${literal};`);
    }
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the select listbox: a nested option type is generated from the
 * iteration leaves, the class exposes both channel APIs (selection value/open),
 * the placeholder, disabled flag, options API and the size carrier, and
 * SelectControl builds the option buttons and owns the listbox surface. The
 * search/empty states, multi-select, authored aria/data styling are withheld.
 */
function selectRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Select") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a select lowering`);
  const root = classes[0]!;
  const trigger = root.members.find(member => member.part === lowering.triggerPart);
  const text = root.members.find(member => member.part === lowering.textPart);
  const content = root.members.find(member => member.part === lowering.contentPart);
  const optionsHost = root.members.find(member => member.part === lowering.optionsContainerPart);
  if (!trigger || trigger.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its select trigger as no native button`);
  if (!text || text.type !== "Label") throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its select label as no text leaf`);
  if (!content) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its listbox surface outside the root class`);
  if (!optionsHost) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders no options host`);
  const optionType = identifier(lowering.itemType);
  const fieldType = (role: string): string => role === "disabled" ? "bool" : "string";
  const optionField = (role: string): string | undefined => lowering.fields.find(field => field.role === role)?.name;
  const struct = [
    `        public readonly struct ${optionType}`,
    "        {",
    ...lowering.fields.map(field => `            public readonly ${fieldType(field.role)} ${identifier(field.name)};`),
    `            public ${optionType}(${lowering.fields.map(field => `${fieldType(field.role)} ${identifier(field.name).toLowerCase()}`).join(", ")})`,
    "            {",
    ...lowering.fields.map(field => `                this.${identifier(field.name)} = ${identifier(field.name).toLowerCase()};`),
    "            }",
    "        }",
  ].join("\n");
  const channel = lowering.channel;
  const open = lowering.openChannel;
  const members: string[] = [
    "        public SelectControl Control { get; }",
    struct,
    `        [UxmlAttribute] public string ${identifier(pascal(channel.valueProp))} { get => Control.Value; set => Control.Value = value; }`,
    `        [UxmlAttribute] public bool ${identifier(pascal(open.valueProp))} { get => Control.Open; set => Control.Open = value; }`,
  ];
  const attach: string[] = [
    `Control = SelectControl.Attach(this, trigger: ${trigger.ref}, text: ${text.ref}, content: ${content.ref}, optionsHost: ${optionsHost.ref}, prefix: ${quote(ctx.prefix!)}, stateClass: ${quote(`${ctx.prefix}--${open.valueProp}`)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  if (open.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(open.defaultValueProp))} { get => Control.DefaultOpen; set => Control.DefaultOpen = value; }`);
  if (lowering.placeholderProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.placeholderProp))} { get => Control.Placeholder; set => Control.Placeholder = value; }`);
  if (lowering.disabledProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.disabledProp))} { get => Control.Disabled; set => Control.Disabled = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  const openHandler = open.changeHandlerProp ?? `${open.valueProp}Changed`;
  members.push(`        public Action<string> ${identifier(pascal(changeHandler))} { get => Control.ValueChanged; set => Control.ValueChanged = value; }`);
  members.push(`        public Action<bool> ${identifier(pascal(openHandler))} { get => Control.OpenChanged; set => Control.OpenChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<string> ValueRequested { get => Control.ValueRequested; set => Control.ValueRequested = value; }");
  members.push("        public bool OpenControlled { get => Control.OpenControlled; set => Control.OpenControlled = value; }");
  members.push("        public Action<bool> OpenRequested { get => Control.OpenRequested; set => Control.OpenRequested = value; }");
  const valueField = optionField("value");
  const labelField = optionField("label");
  const disabledField = optionField("disabled");
  const getterArgs = lowering.fields.map(field => field.role === "value" ? "value" : field.role === "label" ? "label" : field.role === "disabled" ? "disabled" : fieldType(field.role) === "bool" ? "false" : "\"\"").join(", ");
  const optionName = identifier(pascal(lowering.optionsProp));
  members.push(
    [
      `        public ${optionType}[] ${optionName}`,
      "        {",
      `            get => Control.GetOptions<${optionType}>((value, label, disabled) => new ${optionType}(${getterArgs}));`,
      "            set",
      "            {",
      `                var list = value ?? System.Array.Empty<${optionType}>();`,
      `                Control.SetOptions(${valueField === undefined ? "System.Array.Empty<string>()" : `list.Length == 0 ? System.Array.Empty<string>() : System.Array.ConvertAll(list, option => option.${identifier(valueField)})`}, ${labelField === undefined ? "System.Array.Empty<string>()" : `list.Length == 0 ? System.Array.Empty<string>() : System.Array.ConvertAll(list, option => option.${identifier(labelField)})`}, ${disabledField === undefined ? "System.Array.Empty<bool>()" : `list.Length == 0 ? System.Array.Empty<bool>() : System.Array.ConvertAll(list, option => option.${identifier(disabledField)})`});`,
      "            }",
      "        }",
    ].join("\n"),
  );
  void fieldType;
  if (lowering.sizeAxis !== undefined) {
    const prop = ir.styledProps.find(candidate => candidate.name === lowering.sizeAxis);
    const values = ir.variants[lowering.sizeAxis];
    if (prop !== undefined && values !== undefined && ctx.projection.carrierAxes.has(lowering.sizeAxis)) {
      members.push(variantProperty(ctx, prop, values, undefined));
      const literal = defaultLiteral(ir, prop, values);
      if (literal !== undefined) defaults.push(`${identifier(pascal(lowering.sizeAxis))} = ${literal};`);
    }
  }
  return { members, attach, defaults };
}

/**
 * R6-R8 for the dual-list transfer: the class exposes the array options/value
 * API and the transfer runtime owns the two lists, the marking and the
 * add/remove derivation from the declared transfer facts. The authored shell
 * markup is recreated by the runtime from the declared list/control parts; the
 * keyboard, a11y labels and marked-state styling are withheld.
 */
function transferRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Transfer") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a transfer lowering`);
  const channel = lowering.channel;
  const optionsName = identifier(pascal(lowering.optionsProp));
  const members: string[] = [
    "        public TransferControl Control { get; }",
    "        public string[] Options { get => Control.Options; set => Control.Options = value; }",
    `        public string[] ${identifier(pascal(channel.valueProp))} { get => Control.Value; set => Control.Value = value; }`,
  ];
  const attach: string[] = [
    `Control = TransferControl.Attach(this, prefix: ${quote(ctx.prefix!)}, listPart: ${quote(lowering.listPart)}, controlsPart: ${quote(lowering.controlsPart)}, itemPart: ${quote(lowering.itemPart)}, addPart: ${quote(lowering.addPart)}, removePart: ${quote(lowering.removePart)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        public string[] ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<string[]> ${identifier(pascal(changeHandler))} { get => Control.ValueChanged; set => Control.ValueChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<string[]> ValueRequested { get => Control.ValueRequested; set => Control.ValueRequested = value; }");
  void optionsName;
  return { members, attach, defaults };
}

/**
 * R6-R8 for the controlled expansion: the channel becomes the Expanded/
 * DefaultExpanded attributes and the change/request pair, the trigger's
 * conditional label props are painted by the runtime, and the content slot is
 * consumer-owned. Line-clamp measurement and the localised message defaults are
 * withheld.
 */
function expansionRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Expansion") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not an expansion lowering`);
  const channel = lowering.channel;
  const root = classes[0]!;
  const trigger = root.members.find(member => member.part === lowering.triggerPart);
  const content = root.members.find(member => member.part === lowering.contentPart);
  if (!trigger || trigger.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its expansion trigger as no native button`);
  if (!content) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its content slot outside the root class`);
  const members: string[] = [
    "        public ExpansionControl Control { get; }",
    `        [UxmlAttribute] public bool ${identifier(pascal(channel.valueProp))} { get => Control.Expanded; set => Control.Expanded = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(lowering.expandedLabelProp))} { get => Control.ExpandedLabel; set => Control.ExpandedLabel = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(lowering.collapsedLabelProp))} { get => Control.CollapsedLabel; set => Control.CollapsedLabel = value; }`,
  ];
  const attach: string[] = [
    `Control = ExpansionControl.Attach(this, trigger: ${trigger.ref}, prefix: ${quote(ctx.prefix!)}, stateClass: ${quote(`${ctx.prefix}--${channel.valueProp}`)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultExpanded; set => Control.DefaultExpanded = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<bool> ${identifier(pascal(changeHandler))} { get => Control.ExpandedChanged; set => Control.ExpandedChanged = value; }`);
  if (lowering.guardProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.guardProp))} { get => Control.Expandable; set => Control.Expandable = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<bool> ExpandedRequested { get => Control.ExpandedRequested; set => Control.ExpandedRequested = value; }");
  return { members, attach, defaults };
}

/**
 * R6-R8 for the paged set: the numeric channel becomes the int Index/
 * DefaultIndex attributes with change/request, the declared count/disabled props
 * become generated attributes, and PagedSetControl builds the native navigator
 * shell. The composed Button/Input/Pagination/Icon children are not instantiated.
 */
function pagedSetRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "PagedSet") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a paged-set lowering`);
  const channel = lowering.channel;
  const members: string[] = [
    "        public PagedSetControl Control { get; }",
    `        public int ${identifier(pascal(channel.valueProp))} { get => Control.Index; set => Control.Index = value; }`,
  ];
  const attach: string[] = [
    `Control = PagedSetControl.Attach(this, prefix: ${quote(ctx.prefix!)}, previousPart: ${quote(lowering.parts.previous)}, nextPart: ${quote(lowering.parts.next)}, commitPart: ${quote(lowering.parts.commit)}, fieldPart: ${quote(lowering.parts.field)}, inputPart: ${quote(lowering.parts.input)}, contextPart: ${quote(lowering.parts.context)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        public int ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultIndex; set => Control.DefaultIndex = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<int> ${identifier(pascal(changeHandler))} { get => Control.IndexChanged; set => Control.IndexChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<int> IndexRequested { get => Control.IndexRequested; set => Control.IndexRequested = value; }");
  members.push(`        public string[] ${identifier(pascal(lowering.itemsProp))} { get => Control.Items; set => Control.Items = value; }`);
  if (lowering.countProp !== undefined) members.push(`        public int ${identifier(pascal(lowering.countProp))} { get => Control.Count; set => Control.Count = value; }`);
  if (lowering.disabledProp !== undefined) members.push(`        public bool ${identifier(pascal(lowering.disabledProp))} { get => Control.Disabled; set => Control.Disabled = value; }`);
  return { members, attach, defaults };
}

/** R6-R8 for the slide sequence: the index channel, slide labels, autoplay dwell
 * and consumer-authored control labels; the runtime builds the controls and
 * switches viewport children by visibility. */
function sequenceRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Sequence") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a sequence lowering`);
  const channel = lowering.channel;
  const viewport = classes[0]!.members.find(member => member.part === lowering.viewportPart);
  if (!viewport) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its sequence viewport outside the root class`);
  const members: string[] = [
    "        public SequenceControl Control { get; }",
    `        public int ${identifier(pascal(channel.valueProp))} { get => Control.Index; set => Control.Index = value; }`,
    `        public string[] ${identifier(pascal(lowering.itemsProp))} { get => Control.Items; set => Control.Items = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(lowering.startLabelKey))} { get => Control.StartLabel; set => Control.StartLabel = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(lowering.stopLabelKey))} { get => Control.StopLabel; set => Control.StopLabel = value; }`,
  ];
  const attach: string[] = [
    `Control = SequenceControl.Attach(this, viewport: ${viewport.ref}, prefix: ${quote(ctx.prefix!)});`,
  ];
  const defaults: string[] = [];
  if (channel.defaultValueProp !== undefined) members.push(`        public int ${identifier(pascal(channel.defaultValueProp))} { get => Control.DefaultIndex; set => Control.DefaultIndex = value; }`);
  const changeHandler = channel.changeHandlerProp ?? `${channel.valueProp}Changed`;
  members.push(`        public Action<int> ${identifier(pascal(changeHandler))} { get => Control.IndexChanged; set => Control.IndexChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<int> IndexRequested { get => Control.IndexRequested; set => Control.IndexRequested = value; }");
  if (lowering.autoPlayProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.autoPlayProp))} { get => Control.AutoPlay; set => Control.AutoPlay = value; }`);
  if (lowering.durationProp !== undefined) {
    members.push(`        [UxmlAttribute] public int ${identifier(pascal(lowering.durationProp))} { get => Control.Duration; set => Control.Duration = value; }`);
    if (lowering.defaultDurationMs !== undefined) defaults.push(`${identifier(pascal(lowering.durationProp))} = ${lowering.defaultDurationMs};`);
  }
  if (lowering.previousLabelKey !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.previousLabelKey))} { get => Control.PreviousLabel; set => Control.PreviousLabel = value; }`);
  if (lowering.nextLabelKey !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.nextLabelKey))} { get => Control.NextLabel; set => Control.NextLabel = value; }`);
  return { members, attach, defaults };
}

/** R6-R8 for the date grid: ISO date value/month channels, caption/min/max/
 * disabled attributes, and the runtime-built six-week grid shell. Range mode,
 * keyboard roving and localised formats are withheld. */
function dateGridRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "DateGrid") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a date-grid lowering`);
  const value = lowering.valueChannel;
  const month = lowering.monthChannel;
  const members: string[] = [
    "        public DateGridControl Control { get; }",
    `        [UxmlAttribute] public string ${identifier(pascal(value.valueProp))} { get => Control.Value; set => Control.Value = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(month.valueProp))} { get => Control.Month; set => Control.Month = value; }`,
  ];
  const attach: string[] = [
    `Control = DateGridControl.Attach(this, prefix: ${quote(ctx.prefix!)}, headerPart: ${quote(lowering.headerPart)}, captionPart: ${quote(lowering.captionPart)}, gridPart: ${quote(lowering.gridPart)}, navPart: ${quote(lowering.navPart)}, weekdayPart: ${quote(lowering.weekdayPart)}, dayPart: ${quote(lowering.dayPart)});`,
  ];
  const defaults: string[] = [];
  if (value.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(value.defaultValueProp))} { get => Control.DefaultValue; set => Control.DefaultValue = value; }`);
  if (month.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(month.defaultValueProp))} { get => Control.DefaultMonth; set => Control.DefaultMonth = value; }`);
  if (lowering.captionProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.captionProp))} { get => Control.Caption; set => Control.Caption = value; }`);
  if (lowering.minProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.minProp))} { get => Control.MinDate; set => Control.MinDate = value; }`);
  if (lowering.maxProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.maxProp))} { get => Control.MaxDate; set => Control.MaxDate = value; }`);
  if (lowering.disabledProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(lowering.disabledProp))} { get => Control.Disabled; set => Control.Disabled = value; }`);
  const valueHandler = value.changeHandlerProp ?? `${value.valueProp}Changed`;
  const monthHandler = month.changeHandlerProp ?? `${month.valueProp}Changed`;
  members.push(`        public Action<string> ${identifier(pascal(valueHandler))} { get => Control.ValueChanged; set => Control.ValueChanged = value; }`);
  members.push(`        public Action<string> ${identifier(pascal(monthHandler))} { get => Control.MonthChanged; set => Control.MonthChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<string> ValueRequested { get => Control.ValueRequested; set => Control.ValueRequested = value; }");
  members.push("        public bool MonthControlled { get => Control.MonthControlled; set => Control.MonthControlled = value; }");
  members.push("        public Action<string> MonthRequested { get => Control.MonthRequested; set => Control.MonthRequested = value; }");
  return { members, attach, defaults };
}

/** R6-R8 for the command palette: both declared channels, placeholder and the
 * consumer results host. Filtering, empty state, dismissal, keyboard and a11y
 * are withheld. */
function commandRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "Command") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a command lowering`);
  const open = lowering.openChannel;
  const search = lowering.searchChannel;
  const members: string[] = [
    "        public CommandControl Control { get; }",
    `        [UxmlAttribute] public bool ${identifier(pascal(open.valueProp))} { get => Control.Open; set => Control.Open = value; }`,
    `        [UxmlAttribute] public string ${identifier(pascal(search.valueProp))} { get => Control.Search; set => Control.Search = value; }`,
    "        public VisualElement Results { get => Control.ResultsSlot; }",
  ];
  const attach: string[] = [
    `Control = CommandControl.Attach(this, prefix: ${quote(ctx.prefix!)}, overlayPart: ${quote(lowering.overlayPart)}, dialogPart: ${quote(lowering.dialogPart)}, listPart: ${quote(lowering.listPart)}, inputPart: ${quote(lowering.inputPart)});`,
  ];
  const defaults: string[] = [];
  if (open.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public bool ${identifier(pascal(open.defaultValueProp))} { get => Control.DefaultOpen; set => Control.DefaultOpen = value; }`);
  if (search.defaultValueProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(search.defaultValueProp))} { get => Control.DefaultSearch; set => Control.DefaultSearch = value; }`);
  if (lowering.placeholderProp !== undefined) members.push(`        [UxmlAttribute] public string ${identifier(pascal(lowering.placeholderProp))} { get => Control.Placeholder; set => Control.Placeholder = value; }`);
  const openHandler = open.changeHandlerProp ?? `${open.valueProp}Changed`;
  const searchHandler = search.changeHandlerProp ?? `${search.valueProp}Changed`;
  members.push(`        public Action<bool> ${identifier(pascal(openHandler))} { get => Control.OpenChanged; set => Control.OpenChanged = value; }`);
  members.push(`        public Action<string> ${identifier(pascal(searchHandler))} { get => Control.SearchChanged; set => Control.SearchChanged = value; }`);
  members.push("        public bool Controlled { get => Control.Controlled; set => Control.Controlled = value; }");
  members.push("        public Action<bool> OpenRequested { get => Control.OpenRequested; set => Control.OpenRequested = value; }");
  members.push("        public bool SearchControlled { get => Control.SearchControlled; set => Control.SearchControlled = value; }");
  members.push("        public Action<string> SearchRequested { get => Control.SearchRequested; set => Control.SearchRequested = value; }");
  return { members, attach, defaults };
}

/** R6-R8 for the motion loop: the declared full-turn rotation period and the
 * explicit reduced-motion preference input. No channels or delay/inline API. */
function motionLoopRootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "MotionLoop") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a motion-loop lowering`);
  const visual = nativeLoopVisualPlan(ir);
  if (!visual || visual.targetPart !== lowering.targetPart) throw new Error(`UNITY_UNSUPPORTED_LOOP_VISUAL: ${ir.name} has no matching painted target`);
  const target = classes[0]!.members.find(member => member.part === lowering.targetPart);
  if (!target) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its loop target outside the root class`);
  const easing = lowering.easing ?? [0, 0, 1, 1];
  const sizeProp = ir.styledProps.find(prop => prop.name === visual.sizeAxis);
  const thicknessProp = ir.styledProps.find(prop => prop.name === visual.thicknessAxis);
  if (!sizeProp || !thicknessProp) throw new Error(`UNITY_UNSUPPORTED_LOOP_VISUAL: ${ir.name} lacks variant properties`);
  const sizeValues = ir.variants[visual.sizeAxis] ?? [];
  const thicknessValues = ir.variants[visual.thicknessAxis] ?? [];
  const members: string[] = [
    "        public MotionLoopControl Control { get; }",
    "        [UxmlAttribute] public bool ReducedMotion { get => Control.ReducedMotion; set => Control.ReducedMotion = value; }",
    variantProperty(ctx, sizeProp, sizeValues, "Control.Size"),
    variantProperty(ctx, thicknessProp, thicknessValues, undefined),
  ];
  const attach: string[] = [
    `Control = MotionLoopControl.Attach(this, target: ${target.ref}, durationMs: ${lowering.durationMs}, multiplier: ${lowering.multiplier}, easing: new float[] { ${easing.map(value => `${value.toFixed(3)}f`).join(", ")} }, reducedValue: ${lowering.reducedValue}, sizeNames: new string[] { ${sizeValues.map(quote).join(", ")} }, sizePixels: new float[] { ${sizeValues.map(value => `${visual.sizePixels[value]!.toFixed(3)}f`).join(", ")} });`,
  ];
  return { members, attach, defaults: [] };
}

/** R6-R8 for the content-transform host: the declared source string painted on
 * the native text element. Block/mark structure and transform styling are
 * withheld; this is the documented Compose-target degradation. */
function textSourceRootApi(ctx: Context): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior !== "TextSource") throw new Error(`UNITY_UNREACHABLE: ${ir.name} is not a text-source lowering`);
  return {
    members: [`        [UxmlAttribute] public string ${identifier(pascal(lowering.textProp))} { get => text; set => text = value ?? ""; }`],
    attach: [],
    defaults: [],
  };
}

/** R6-R8: the root's behavior, channel API and props. */
function rootApi(ctx: Context, classes: ClassPlan[]): RootApi {
  const { ir, lowering } = ctx;
  if (lowering.behavior === "Action") return actionRootApi(ctx);
  if (lowering.behavior === "Passive") return passiveRootApi(ctx);
  if (lowering.behavior === "Progress") return progressRootApi(ctx, classes);
  if (lowering.behavior === "Slots") return slotsRootApi(ctx);
  if (lowering.behavior === "Coachmark") return coachmarkRootApi(ctx, classes);
  if (lowering.behavior === "Anchor") return anchorRootApi(ctx);
  if (lowering.behavior === "Media") return mediaRootApi(ctx);
  if (lowering.behavior === "Avatar") return avatarRootApi(ctx, classes);
  if (lowering.behavior === "Tree") return treeRootApi(ctx, classes);
  if (lowering.behavior === "ProjectedText") return projectedTextRootApi(ctx, classes);
  if (lowering.behavior === "PageStrip") return pageStripRootApi(ctx);
  if (lowering.behavior === "Otp") return otpRootApi(ctx, classes);
  if (lowering.behavior === "ChoiceGroup") return choiceGroupRootApi(ctx);
  if (lowering.behavior === "Select") return selectRootApi(ctx, classes);
  if (lowering.behavior === "Transfer") return transferRootApi(ctx);
  if (lowering.behavior === "Expansion") return expansionRootApi(ctx, classes);
  if (lowering.behavior === "PagedSet") return pagedSetRootApi(ctx);
  if (lowering.behavior === "Sequence") return sequenceRootApi(ctx, classes);
  if (lowering.behavior === "DateGrid") return dateGridRootApi(ctx);
  if (lowering.behavior === "Command") return commandRootApi(ctx);
  if (lowering.behavior === "MotionLoop") return motionLoopRootApi(ctx, classes);
  if (lowering.behavior === "TextSource") return textSourceRootApi(ctx);
  if (lowering.behavior === "TextInput") return textInputRootApi(ctx, classes);
  if (lowering.behavior === "ComposedAction") return composedActionRootApi(ctx, classes);
  const { channel } = lowering;
  const behavior = behaviorMember[lowering.behavior];
  // The runtime control type and the member name differ for the disclosure
  // (the member keeps the behavior name; the class is DisclosureControl).
  const behaviorType = lowering.behavior === "Disclosure" ? "DisclosureControl" : lowering.behavior === "Modal" ? "ModalSurface" : lowering.behavior === "Toast" ? "ToastSurface" : lowering.behavior;
  const members: string[] = [`        public ${behaviorType} ${behavior} { get; }`];
  const attach: string[] = [];
  const defaults: string[] = [];
  const root = classes[0]!;
  const boolean = channel.valueType === "boolean";
  if (lowering.behavior === "BooleanControl") {
    // The form-control part is either a rendered child (Switch/Checkbox) or the
    // root itself (ToggleSwitch); the latter binds native activation on the
    // generated root and exposes Trigger = this.
    const control = root.members.find(m => m.part === lowering.control.name);
    if (lowering.control.name === ir.dom?.part) {
      if (ir.dom.tag !== BUTTON_TAG) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} root form-control part must be a button element`);
      members.push(`        public ${NATIVE_BUTTON} Trigger => this;`);
      attach.push(`${behavior} = BooleanControl.Attach(this, control: this, stateClass: ${quote(lowering.stateClass)}, labelHost: null);`);
    } else {
      if (!control) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its form-control part ${lowering.control.name} outside the root class`);
      members.push(`        public ${control.type} Trigger => ${control.ref};`);
      // HTML label semantics: a `label` root activates the control it contains.
      attach.push(`${behavior} = BooleanControl.Attach(this, control: ${control.ref}, stateClass: ${quote(lowering.stateClass)}, labelHost: ${ir.dom?.tag === LABEL_TAG ? "this" : "null"});`);
    }
  } else if (lowering.behavior === "Disclosure") {
    const trigger = root.members.find(m => m.part === lowering.trigger.name);
    const content = root.members.find(m => m.part === lowering.content.name);
    if (!trigger || trigger.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its disclosure trigger ${lowering.trigger.name} as no native button`);
    if (!content) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its disclosure content ${lowering.content.name} outside the root class`);
    members.push(`        public ${trigger.type} Trigger => ${trigger.ref};`);
    attach.push(`${behavior} = DisclosureControl.Attach(this, summary: ${trigger.ref}, content: ${content.ref}, stateClass: ${quote(lowering.stateClass)});`);
  } else if (lowering.behavior === "Modal") {
    const trigger = root.members.find(m => m.part === lowering.trigger.name);
    const content = root.members.find(m => m.part === lowering.content.name);
    const overlay = lowering.overlay === undefined ? undefined : root.members.find(m => m.part === lowering.overlay!.name);
    if (!trigger || trigger.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its modal trigger ${lowering.trigger.name} as no native button`);
    if (!content) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its modal content ${lowering.content.name} outside the root class`);
    if (lowering.overlay !== undefined && !overlay) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its modal overlay ${lowering.overlay.name} outside the root class`);
    if (content.ref !== "Content") members.push(`        public VisualElement Content => ${content.ref};`);
    attach.push(`${behavior} = ModalSurface.Attach(this, content: ${content.ref}, overlay: ${overlay ? overlay.ref : "null"}, trigger: ${trigger.ref}, stateClass: ${quote(lowering.stateClass)});`);
    if (lowering.placementProp !== undefined) {
      const placement = ir.styledProps.find(prop => prop.name === lowering.placementProp);
      const values = ir.variants[lowering.placementProp];
      if (placement !== undefined && values !== undefined && ctx.projection.carrierAxes.has(lowering.placementProp)) {
        const name = identifier(pascal(lowering.placementProp));
        const args = values.map(quote).join(", ");
        members.push(`        [UxmlAttribute] public string ${name} { get => Variants.Get(this, ${quote(ir.classRecipe.base)}, ${args}); set { Variants.Set(this, ${quote(ir.classRecipe.base)}, value, ${args}); ${behavior}.Placement = value; } }`);
        const literal = defaultLiteral(ir, placement, values);
        if (literal !== undefined) defaults.push(`${name} = ${literal};`);
      }
    }
    if (lowering.dismissibleProp !== undefined) {
      const dismissible = identifier(pascal(lowering.dismissibleProp));
      members.push(`        [UxmlAttribute] public bool ${dismissible} { get => ${behavior}.Dismissible; set => ${behavior}.Dismissible = value; }`);
      const literal = defaultLiteral(ir, ir.styledProps.find(p => p.name === lowering.dismissibleProp)!);
      if (literal !== undefined) defaults.push(`${dismissible} = ${literal};`);
    }
    for (const trigger of ir.behavior.normalizedDismissalTriggers) {
      for (const propName of trigger.enabledByProps ?? []) {
        if (propName === lowering.dismissibleProp) continue;
        const prop = ir.styledProps.find(candidate => candidate.name === propName);
        if (prop === undefined) continue;
        const name = identifier(pascal(propName));
        const knob = `${behavior}.CloseOn${pascal(trigger.event)}`;
        members.push(`        [UxmlAttribute] public bool ${name} { get => ${knob}; set => ${knob} = value; }`);
        defaults.push(`${name} = ${trigger.defaultEnabled};`);
      }
    }
  } else if (lowering.behavior === "Toast") {
    const item = root.members.find(m => m.part === lowering.content.name);
    const close = root.members.find(m => m.part === lowering.close.name);
    const title = lowering.title === undefined ? undefined : root.members.find(m => m.part === lowering.title!.name);
    if (!item) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its toast item ${lowering.content.name} outside the root class`);
    if (!close || close.type !== NATIVE_BUTTON) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its toast close ${lowering.close.name} as no native button`);
    if (lowering.title !== undefined && !title) throw new Error(`UNITY_UNSUPPORTED_ANATOMY: ${ir.name} renders its toast title ${lowering.title.name} outside the root class`);
    attach.push(`${behavior} = ToastSurface.Attach(this, item: ${item.ref}, close: ${close.ref}, title: ${title ? title.ref : "null"}, stateClass: ${quote(lowering.stateClass)});`);
    if (title) members.push(`        [UxmlAttribute] public string Title { get => ${behavior}.Title; set => ${behavior}.Title = value; }`);
    if (lowering.timingProp !== undefined) members.push(`        [UxmlAttribute] public float Duration { get => ${behavior}.Duration; set => ${behavior}.Duration = value; }`);
  } else if (lowering.behavior === "ItemGroup") {
    const { focus } = lowering;
    attach.push(`${behavior} = ItemGroup.Attach(this, triggerClass: ${quote(`${ctx.prefix}__${lowering.trigger.name}`)}, contentClass: ${quote(`${ctx.prefix}__${lowering.content.name}`)}, operation: ${quote(lowering.operation)}, stateClass: ${quote(lowering.stateClass)}, multiple: ${lowering.multiple}, focus: ${quote(focus.strategy)}, orientation: ${quote(focus.orientation)}, wrap: ${focus.wrap});`);
  } else {
    members.push(`        public ${NATIVE_BUTTON} Trigger => ${behavior}.Trigger;`, `        public VisualElement Content => ${behavior}.Content;`);
    // A declared placement default reaches the surface through the Placement
    // prop's default assignment below, not through Attach.
    const classes = `triggerClass: ${quote(`${ctx.prefix}__${lowering.trigger.name}`)}, contentClass: ${quote(`${ctx.prefix}__${lowering.content.name}`)}`;
    if (lowering.openOnHover) {
      attach.push(`${behavior} = AnchoredSurface.Attach(this, ${classes}, stateClass: null, openOnHover: true, openOnFocus: ${lowering.openOnFocus === true}, closeOnPointerLeave: ${lowering.closeOnPointerLeave === true}, contentFocusable: ${lowering.contentFocusable !== false});`);
    } else {
      attach.push(`${behavior} = AnchoredSurface.Attach(this, ${classes}, stateClass: ${quote(lowering.stateClass!)});`);
    }
  }
  const valueProp = identifier(pascal(channel.valueProp));
  if (boolean) {
    members.push(
      `        [UxmlAttribute] public bool ${valueProp} { get => ${behavior}.Value; set => ${behavior}.Value = value; }`,
      `        public bool value { get => ${behavior}.Value; set => ${behavior}.Value = value; }`,
      `        public bool Controlled { get => ${behavior}.Controlled; set => ${behavior}.Controlled = value; }`,
      `        public event Action<bool> ValueRequested { add => ${behavior}.ValueRequested += value; remove => ${behavior}.ValueRequested -= value; }`,
      `        public void SetValueWithoutNotify(bool next) => ${behavior}.SetValueWithoutNotify(next);`,
      `        public void RequestValue(bool next) => ${behavior}.RequestValue(next);`,
    );
  } else {
    members.push(
      `        [UxmlAttribute] public string ${valueProp} { get => ${behavior}.Value; set => ${behavior}.Value = value; }`,
      `        public string[] Values { get => ${behavior}.Values; set => ${behavior}.Values = value; }`,
      `        public bool Controlled { get => ${behavior}.Controlled; set => ${behavior}.Controlled = value; }`,
      `        public event Action<string[]> ValueRequested { add => ${behavior}.ValueRequested += value; remove => ${behavior}.ValueRequested -= value; }`,
      `        public event Action<string[]> ValueChanged { add => ${behavior}.ValueChanged += value; remove => ${behavior}.ValueChanged -= value; }`,
    );
  }
  // R5b: a string prop bound to a rendered text leaf becomes a UxmlAttribute
  // that paints the label's text; the leaf keeps its part identity and styles.
  const textProps = new Map<string, ElementPlan>();
  if (lowering.behavior !== "Toast") {
    for (const member of root.members) if (member.textBinding && !textProps.has(member.textBinding)) textProps.set(member.textBinding, member);
  }
  for (const [propName, member] of textProps) {
    const name = identifier(pascal(propName));
    members.push(`        [UxmlAttribute] public string ${name} { get => ${member.ref}.text; set { ${member.ref}.text = value ?? ""; } }`);
    const prop = ir.styledProps.find(candidate => candidate.name === propName);
    const literal = prop === undefined ? undefined : defaultLiteral(ir, prop);
    if (literal !== undefined && typeof literal === "string") defaults.push(`${name} = ${literal};`);
  }
  const disabled = disabledProp(ir);
  const dismissal = lowering.behavior === "AnchoredSurface" || lowering.behavior === "Modal" ? ir.behavior.normalizedDismissalTriggers.filter(t => t.enabledByProp) : [];
  const declaredDismissal = lowering.behavior === "AnchoredSurface"
    ? resolveAnchoredSurfacePolicy(ir.surface!).publicDismissalProps.map(d => d.prop)
    : lowering.behavior === "Modal"
      ? ir.behavior.normalizedDismissalTriggers.flatMap(trigger => [...(trigger.enabledByProp === undefined ? [] : [trigger.enabledByProp]), ...(trigger.enabledByProps ?? [])])
      : [];
  const placement = lowering.behavior === "AnchoredSurface" ? ir.surface?.positioning?.placementProp : undefined;
  const channelProps = new Set([channel.valueProp, channel.defaultValueProp, channel.changeHandlerProp]);
  const carriers = ctx.projection.carrierAxes;
  for (const prop of ir.styledProps) {
    if (channelProps.has(prop.name) || textProps.has(prop.name)) continue;
    if (lowering.behavior === "Modal" && lowering.placementProp === prop.name) continue;
    const name = identifier(pascal(prop.name));
    if (prop.name === disabled) {
      members.push(`        [UxmlAttribute] public bool ${name} { get => !enabledSelf; set => SetEnabled(!value); }`);
      continue;
    }
    const trigger = dismissal.find(t => t.enabledByProp === prop.name);
    if (trigger) {
      const knob = `${behavior}.CloseOn${pascal(trigger.event)}`;
      members.push(`        [UxmlAttribute] public bool ${name} { get => ${knob}; set => ${knob} = value; }`);
      defaults.push(`${name} = ${trigger.defaultEnabled && declaredDismissal.includes(prop.name)};`);
      continue;
    }
    const values = ir.variants[prop.name];
    const option = lowering.behavior === "ItemGroup" ? ITEM_GROUP_OPTIONS[prop.name] : undefined;
    if (option?.kind === "boolean") {
      const knob = `${behavior}.${option.knob}`;
      members.push(`        [UxmlAttribute] public bool ${name} { get => ${knob}; set => ${knob} = value; }`);
      const literal = defaultLiteral(ir, prop);
      if (literal !== undefined) defaults.push(`${name} = ${literal};`);
      continue;
    }
    const knob = option ? (option.knob ? `${behavior}.${option.knob}` : undefined) : prop.name === placement ? `${behavior}.Placement` : undefined;
    // A variant axis emits when the attached behavior consumes it (the
    // item-group vocabulary, the surface placement prop) or when the USS
    // projection emits a `<prefix>--<value>` carrier for it (S6); an axis with
    // neither would be an attribute that changes nothing.
    if (values && (option || prop.name === placement || carriers.has(prop.name))) {
      members.push(variantProperty(ctx, prop, values, knob));
      const literal = defaultLiteral(ir, prop, values);
      if (literal !== undefined) defaults.push(`${name} = ${literal};`);
    } else if (knob) {
      members.push(`        [UxmlAttribute] public string ${name} { get => ${knob}; set => ${knob} = value; }`);
      const literal = defaultLiteral(ir, prop);
      if (literal !== undefined) defaults.push(`${name} = ${literal};`);
    }
  }
  return { members, attach, defaults };
}

/** R4: interaction trigger parts carry a per-part Disabled; the pairing key
 * (the web `value` prop) exists only where a behavior pairs parts by it — the
 * ItemGroup trigger and content parts. */
function keyedRole(ctx: Context, part: PartIR | undefined): { keyed: boolean; trigger: boolean } {
  const { lowering } = ctx;
  const trigger = !!part && !!ctx.ir.interaction?.triggers.some(t => t.part.name === part.name);
  const keyed = !!part && lowering.behavior === "ItemGroup" && (part.name === lowering.trigger.name || part.name === lowering.content.name);
  return { keyed, trigger };
}

function compoundApi(ctx: Context, cls: ClassPlan): string[] {
  const role = keyedRole(ctx, cls.part);
  const members: string[] = [];
  if (role.keyed) members.push("        [UxmlAttribute] public string Value { get; set; }");
  if (role.trigger) members.push("        [UxmlAttribute] public bool Disabled { get => !enabledSelf; set => SetEnabled(!value); }");
  return members;
}

/** Runtime interface every keyed compound part implements (see R4). */
const KEYED_PART_INTERFACE = "IKeyedPart";

function declaration(element: ElementPlan): string {
  return element.declaration === "private"
    ? `        private readonly ${element.type} ${element.ref} = new ${element.type}();`
    : `        public ${element.type} ${element.ref} { get; } = new ${element.type}();`;
}

/** Every element under `parent`, depth-first, paired with its parent. */
function descendants(parent: ElementPlan): [ElementPlan, ElementPlan][] {
  return parent.children.flatMap(child => [[child, parent] as [ElementPlan, ElementPlan], ...descendants(child)]);
}

function constructorTree(parent: ElementPlan, out: string[]): void {
  for (const child of parent.children) {
    if (child.declaration === "local") out.push(`var ${child.ref} = new ${child.type}();`);
    if (child.identity) out.push(`${child.ref}.name = ${quote(child.identity.name)};`, `${child.ref}.AddToClassList(${quote(child.identity.className)});`);
    if (child.text !== undefined) out.push(`${child.ref}.text = ${quote(child.text)};`);
    for (const attr of child.refAttrs ?? []) out.push(`${child.ref}.${attr.prop} = ${quote(attr.value)};`);
    // Generated anatomy belongs to the element's own hierarchy, never to its
    // contentContainer (which is reserved for consumer-composed content).
    const add = parent.ref === "this" ? "hierarchy.Add" : `${parent.ref}.Add`;
    out.push(`${add}(${child.ref});`);
    constructorTree(child, out);
  }
}

function assertUniqueMembers(ctx: Context, cls: ClassPlan, members: string[]): void {
  // Each entry is one member; its name is the first identifier on its first
  // line followed by a body, initializer, parameter list or the line end.
  const names = members.map(m => m.split("\n")[0]!.match(/(\w+)\s*(?:\{|=>|=|\(|;|$)/)?.[1]).filter((n): n is string => !!n);
  const seen = new Set<string>([cls.name]);
  for (const name of names) {
    if (seen.has(name)) throw new Error(`UNITY_IDENTIFIER_COLLISION: ${ctx.ir.name} ${cls.name} declares ${name} twice (or as its own class name)`);
    seen.add(name);
  }
}

function emitClass(ctx: Context, cls: ClassPlan, api: RootApi | undefined): string {
  const channel = hasChannel(ctx.lowering) ? ctx.lowering.channel : undefined;
  const interfaces = cls.isRoot
    ? (channel?.valueType === "boolean" ? ", INotifyValueChanged<bool>" : "")
    : (keyedRole(ctx, cls.part).keyed ? `, ${KEYED_PART_INTERFACE}` : "");
  const members: string[] = [];
  if (cls.isRoot && channel) members.push(`        public const string ChannelName = ${quote(channel.name)};`, `        public const string ChangeHandler = ${quote(channel.changeHandlerProp)};`);
  // Public part properties (document order) precede the private insertion host.
  members.push(...cls.members.filter(m => m.declaration === "property").map(declaration), ...cls.members.filter(m => m.declaration === "private").map(declaration));
  if (cls.contentContainer) members.push(`        public override VisualElement contentContainer => ${cls.contentContainer};`);
  members.push(...(api ? api.members : compoundApi(ctx, cls)));
  assertUniqueMembers(ctx, cls, members);
  const body: string[] = [];
  if (cls.root.identity?.name) body.push(`name = ${quote(cls.root.identity.name)};`);
  if (cls.root.identity) body.push(`AddToClassList(${quote(cls.root.identity.className)});`);
  constructorTree(cls.root, body);
  // USS has no `gap`: the projection lowers it to --fsds-gap and the runtime
  // Gap helper spaces the children of every element carrying that fact, and
  // of a composed-content host whose owner carries it (the host restates the
  // owner's container facts, A4).
  const gapped = (element: ElementPlan | undefined): boolean => !!element?.identity && ctx.projection.gapClasses.has(element.identity.className);
  if (gapped(cls.root)) body.push(`Gap.Attach(${cls.root.ref});`);
  for (const [element, parent] of descendants(cls.root)) {
    if (gapped(element) || (element.insertion && gapped(parent))) body.push(`Gap.Attach(${element.ref});`);
  }
  if (api) body.push(...api.attach, ...api.defaults);
  return [
    "    [UxmlElement]",
    `    public partial class ${cls.name} : ${cls.base}${interfaces}`,
    "    {",
    ...members,
    `        public ${cls.name}()`,
    "        {",
    ...body.map(line => `            ${line}`),
    "        }",
    "    }",
  ].join("\n");
}

export interface UnityComponentSource {
  lowering: UnityLowering;
  /** Generated class names, root first. */
  classes: string[];
  /** Composed-content hosts the classes create (the USS projection restates their owners' container facts). */
  hosts: ContentHost[];
  source: string;
}

/** The generated C# for one component: root class plus one class per compound part. */
export function walkComponent(ir: ComponentIR): UnityComponentSource {
  const lowering = unityLowering(ir);
  const glyph = unityGlyphPlan(ir, lowering);
  if (lowering.behavior === "Passive") assertPassiveAnatomy(ir, ir.dom, glyph, node => isOmittedPassiveDecoration(ir, lowering, node), lowering.textProp);
  const ctx: Context = { ir, lowering, compound: new Map(ir.compoundParts.map(p => [p.name, p])), triggers: triggerParts(ir), prefix: ir.cssPrefix, projection: projectComponent(ir, lowering), hosts: [], glyph };
  const classes = planClasses(ctx);
  const api = rootApi(ctx, classes);
  const blocks = classes.map((cls, index) => emitClass(ctx, cls, index === 0 ? api : undefined));
  const omissionComments = projectedCollections(ir).map(node => "// Omitted projectedCollection: " + JSON.stringify({ part: node.part ?? "root", ...node.projectedCollection })).join("\n");
  const source = `// Generated from ComponentIR. Regenerate with pnpm run generate:unity.\n${omissionComments}${omissionComments ? "\n" : ""}using System;\nusing UnityEngine.UIElements;\n\nnamespace FullStackDS\n{\n${blocks.join("\n\n")}\n}\n`;
  return { lowering, classes: classes.map(c => c.name), hosts: ctx.hosts, source };
}

/** Public members (`public [new] bool|string X {`) the ROOT class declares;
 * the realisation check reads these, not compound sub-element members. */
export function rootPublicMembers(source: string, rootClass: string): Set<string> {
  const start = source.indexOf(`public partial class ${rootClass} :`);
  if (start < 0) return new Set();
  const next = source.indexOf("[UxmlElement]", start);
  const body = source.slice(start, next < 0 ? undefined : next);
  return new Set([...body.matchAll(/public (?:new )?(?:bool|string|float|double|int|Action) (\w+) \{/g)].map(m => m[1]!));
}
