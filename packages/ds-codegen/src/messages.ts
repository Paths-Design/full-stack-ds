import type { ComponentContract, ContractMessage } from "./contract.js";
import type { BindingExpression, DomNodeIR, ResolvedPropIR } from "./ir.js";
import type { SequenceIR } from "./sequence.js";

/**
 * A translatable string owned by a component, normalized from the contract
 * `messages` block. `catalogKey` (`<Component>.<key>`) is the one name every
 * runtime catalog uses: web/RN catalogs nest it as `{ [Component]: { [key] } }`,
 * SwiftUI looks it up in the `FsdsComponents` string table, Compose reads it
 * from `LocalFsdsMessages`.
 */
export interface MessageIR {
  key: string;
  catalogKey: string;
  /** Direct input for consumer-authored messages. Catalog fallback is inapplicable. */
  sourceProp?: string;
  defaultMessage: string;
  description: string;
  /** Placeholder names, in declaration order; each appears as `{name}`. */
  params: string[];
}

/** Message-backed references the IR tracks so every declared message is used. */
export type MessageBinding = Extract<BindingExpression, { kind: "message" }>;

export function messageCatalogKey(component: string, key: string): string {
  return `${component}.${key}`;
}

/** `{name}` placeholders in source order, without duplicates. */
export function messagePlaceholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{([a-z][A-Za-z0-9]*)\}/g)].map((m) => m[1]))];
}

export function buildMessages(contract: ComponentContract): MessageIR[] {
  return Object.entries(contract.messages ?? {}).map(([key, message]: [string, ContractMessage]) => ({
    key,
    catalogKey: messageCatalogKey(contract.name, key),
    ...(message.sourceProp ? { sourceProp: message.sourceProp } : {}),
    defaultMessage: message.defaultMessage ?? "",
    description: message.description,
    params: message.params ?? [],
  }));
}

/** Visit a binding and every nested operand. */
export function visitBinding(expr: BindingExpression | undefined, visit: (expr: BindingExpression) => void): void {
  if (!expr) return;
  visit(expr);
  switch (expr.kind) {
    case "conditional":
      visitBinding(expr.condition, visit);
      visitBinding(expr.whenTrue, visit);
      visitBinding(expr.whenFalse, visit);
      break;
    case "projection":
      visitBinding(expr.source, visit);
      visitBinding(expr.selection, visit);
      visitBinding(expr.fallback, visit);
      break;
    case "valueMap":
      visitBinding(expr.source, visit);
      break;
    default:
      break;
  }
}

/** Visit every binding in a DOM subtree: attributes, properties, content and component-instance bindings. */
function visitDomBindings(node: DomNodeIR | undefined, visit: (expr: BindingExpression) => void): void {
  if (!node) return;
  for (const expr of Object.values(node.bindings)) visitBinding(expr, visit);
  for (const expr of Object.values(node.propertyBindings)) visitBinding(expr, visit);
  if (node.content && "kind" in node.content) visitBinding(node.content as BindingExpression, visit);
  for (const child of node.children) visitDomBindings(child, visit);
}

/** Every message reference inside a binding, including nested operands. */
export function collectMessageBindings(expr: BindingExpression | undefined, out: MessageBinding[] = []): MessageBinding[] {
  visitBinding(expr, (e) => {
    if (e.kind === "message") out.push(e);
  });
  return out;
}

/** All message bindings in a DOM subtree: attributes, content and component-instance bindings. */
export function collectDomMessageBindings(node: DomNodeIR | undefined, out: MessageBinding[] = []): MessageBinding[] {
  visitDomBindings(node, (e) => {
    if (e.kind === "message") out.push(e);
  });
  return out;
}

/**
 * Lower a message reference for a TypeScript-family backend. `catalog` is the
 * backend's in-scope resolved-messages accessor (`fsdsMessages`,
 * `fsdsMessages.value`, `this.fsdsMessages.value`, ...); `renderParam` lowers
 * each param binding with the backend's own walker. A parameterized message
 * goes through the runtime's `formatFsdsMessage` so translators control word
 * order; nothing is concatenated in generated code.
 */
export function composeMessageExpression(
  catalog: string,
  binding: MessageBinding,
  renderParam: (value: BindingExpression) => string | null,
): string | null {
  const access = binding.sourceProp
    ? renderParam({ kind: "prop", prop: binding.sourceProp })
    : `${catalog}.${binding.key}`;
  if (access === null) return null;
  if (binding.params.length === 0) return access;
  const params: string[] = [];
  for (const param of binding.params) {
    const rendered = renderParam(param.value);
    if (rendered === null) return null;
    params.push(`${param.name}: ${rendered}`);
  }
  return `formatFsdsMessage(${access}, { ${params.join(", ")} })`;
}

/** The defaults object literal a TypeScript-family backend passes to its catalog lookup. */
export function messageDefaultsLiteral(messages: MessageIR[]): string {
  return `{ ${messages.filter(m => !m.sourceProp).map((m) => `${m.key}: ${JSON.stringify(m.defaultMessage)}`).join(", ")} }`;
}

/** Consumer inputs take precedence over any catalog supplied by an ancestor. */
export function needsCatalog(ir: { messages: MessageIR[] }): boolean {
  return ir.messages.some(message => !message.sourceProp);
}

/** Sequence controllers read run-time props in script scope, outside the DOM walker. */
export function sequenceMessageSource(ir: { name: string; messages: MessageIR[] }, key: string, catalog: string, prefix = ""): string {
  const source = findMessage(ir, key).sourceProp;
  return source ? prefix + source : `${catalog}.${key}`;
}

/** Module-level constant name holding a component's default messages. */
export function messageDefaultsName(component: string): string {
  return `${component.replace(/[^A-Za-z0-9]/g, "")}Messages`;
}

/** True when any binding in the tree carries message params (needs `formatFsdsMessage`). */
export function usesMessageFormatting(ir: { dom?: DomNodeIR | null }): boolean {
  return collectDomMessageBindings(ir.dom ?? undefined).some((b) => b.params.length > 0);
}

/** True when the IR carries any message the backend must resolve at runtime. */
export function usesMessages(ir: { messages: MessageIR[] }): boolean {
  return ir.messages.length > 0;
}

export function findMessage(ir: { name: string; messages: MessageIR[] }, key: string): MessageIR {
  const message = ir.messages.find((m) => m.key === key);
  if (!message) throw new Error(`[MESSAGE_INVALID] ${ir.name}: unknown message '${key}'`);
  return message;
}

/**
 * Check the messages block against every reference: references parse, keys resolve, each
 * message's `{name}` placeholders equal its declared params, each binding
 * supplies exactly the declared params, prop defaults and sequence labels
 * name parameter-free messages (the slide position takes `index` and
 * `count`), and every declared message is referenced at least once.
 */
export function validateMessages(
  contract: ComponentContract,
  messages: MessageIR[],
  dom: DomNodeIR | undefined,
  props: ResolvedPropIR[],
  sequence: SequenceIR | null,
): void {
  const fail = (detail: string): never => {
    throw new Error(`[MESSAGE_INVALID] ${contract.name}: ${detail}`);
  };
  const byKey = new Map(messages.map((m) => [m.key, m]));
  for (const message of messages) {
    const placeholders = messagePlaceholders(message.defaultMessage).sort();
    const declared = [...message.params].sort();
    if (new Set(message.params).size !== message.params.length) fail(`message '${message.key}' declares a param twice`);
    if (message.sourceProp) {
      const source = props.find((prop) => prop.name === message.sourceProp);
      if (!source?.required || source.type !== "string" || source.defaultExpr !== undefined || source.defaultMessage) {
        fail(`message '${message.key}' requires an explicit string prop '${message.sourceProp}' without a default`);
      }
      continue;
    }
    if (placeholders.join(",") !== declared.join(",")) {
      fail(`message '${message.key}' placeholders {${placeholders.join("}, {")}} do not match params [${declared.join(", ")}]`);
    }
  }
  // A `message:` reference the parser could not read falls through to a
  // literal, which would render the reference text itself.
  visitDomBindings(dom, (expr) => {
    if (expr.kind === "literal" && expr.value.startsWith("message:")) {
      fail(`malformed message reference '${expr.value}'; expected message:<key> or message:<key>(<name>=<binding>, ...)`);
    }
  });
  const used = new Set<string>();
  const reference = (key: string, where: string, params: string[]) => {
    const message = byKey.get(key);
    if (!message) return fail(`${where} references unknown message '${key}'`);
    if ([...params].sort().join(",") !== [...message.params].sort().join(",")) {
      fail(`${where} supplies params [${params.join(", ")}] but message '${key}' declares [${message.params.join(", ")}]`);
    }
    used.add(key);
  };
  for (const binding of collectDomMessageBindings(dom)) {
    reference(binding.key, "DOM binding", binding.params.map((p) => p.name));
  }
  const members = new Map(
    [
      ...(contract.props?.designed?.members ?? []),
      ...(contract.props?.constrained?.members ?? []),
      ...(contract.props?.styled?.members ?? []),
    ].map((m) => [m.name, m]),
  );
  for (const prop of props) {
    const member = members.get(prop.name);
    if (!member?.defaultMessage) continue;
    if (member.default !== undefined) fail(`prop '${prop.name}' declares both default and defaultMessage`);
    const stringTyped = prop.propType.kind === "string" || prop.type.trim() === "string";
    if (!stringTyped) fail(`prop '${prop.name}' has defaultMessage but is not string-typed`);
    reference(member.defaultMessage, `prop '${prop.name}' defaultMessage`, []);
  }
  if (sequence) {
    reference(sequence.labels.start, "sequence.labels.start", []);
    reference(sequence.labels.stop, "sequence.labels.stop", []);
    reference(sequence.labels.item, "sequence.labels.item", []);
    reference(sequence.labels.position, "sequence.labels.position", ["index", "count"]);
  }
  for (const message of messages) {
    if (!used.has(message.key)) fail(`message '${message.key}' is declared but never referenced`);
  }
}
