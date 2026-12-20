import type { ComponentContract } from "./contract.js";
import type { BindingExpression, ComponentIR, DomNodeIR } from "./ir.js";

export interface FormSubmissionIR {
  nameProp: string;
  value: BindingExpression;
  disabledProp?: string;
  encoding: "string" | "date";
  omitEmpty: boolean;
}

export function buildFormSubmission(contract: ComponentContract, dom: DomNodeIR | undefined): FormSubmissionIR | undefined {
  const form = contract.form;
  if (!dom || !form?.participates || !form.name || !form.serialization) return undefined;
  const source = /^channel:(\w+)$/.exec(form.serialization.valueSource);
  if (!source) return undefined;
  const nativeCarrier = (node: DomNodeIR): boolean =>
    (["input", "select", "textarea"].includes(node.tag) && node.bindings.name?.kind === "prop" && node.bindings.name.prop === form.name!.prop) || node.children.some(nativeCarrier);
  if (nativeCarrier(dom)) return undefined;
  const props = Object.values(contract.props ?? {}).flatMap(bucket => bucket?.members ?? []);
  return {
    nameProp: form.name.prop,
    value: { kind: "channel", channel: source[1]!, field: "value" },
    ...(props.some(p => p.name === "disabled") ? { disabledProp: "disabled" } : {}),
    encoding: form.serialization.encoding ?? "string",
    omitEmpty: form.serialization.omitWhen === "empty",
  };
}

export function formSerializerSource(ir: ComponentIR): string {
  return ir.formSubmission ? `\nfunction fsdsFormValues(value: unknown, encoding: "date" | "string", omitEmpty: boolean): string[] {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  return values.flatMap((item: unknown) => {
    if (encoding === "date") {
      if (!(item instanceof Date) || !Number.isFinite(item.getTime())) return [];
      const year = String(item.getFullYear()).padStart(4, "0");
      return [year + "-" + String(item.getMonth() + 1).padStart(2, "0") + "-" + String(item.getDate()).padStart(2, "0")];
    }
    if (typeof item !== "string" || (omitEmpty && item === "")) return [];
    return [item];
  });
}\n` : "";
}


/** A native radio group can have no checked option. The empty string is a
 * valid option value, so only accepted state can be absent. Requests still
 * carry the declared option type. */
export function hasOptionalSelection(ir: ComponentIR, channel: string): boolean {
  const control = ir.compositeControl;
  return control?.nativeRadio === true && control.channel.name === channel;
}

export function acceptedChannelType(ir: ComponentIR, channel: string, type: string): string {
  return hasOptionalSelection(ir, channel) ? `${type} | undefined` : type;
}
