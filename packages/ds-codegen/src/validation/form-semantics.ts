import { nativeFormCarrier } from "../form-submission.js";
import type { ComponentContract } from "../contract.js";
import type { ValidationIssue } from "../validate.js";

/** Native submission metadata must resolve independently of the rendered framework. */
export function validateFormSemantics(
  contract: ComponentContract,
  props: ReadonlySet<string>,
  channels: ReadonlySet<string>,
): ValidationIssue[] {
  const form = contract.form;
  if (!form) return [];
  const issues: ValidationIssue[] = [];
  const issue = (pointer: string, message: string) => issues.push({ pointer: `/form/${pointer}`, message });
  for (const key of ["name", "formProp", "required"] as const) {
    const ref = form[key];
    if (ref && !props.has(ref.prop)) issue(`${key}/prop`, `references undeclared prop "${ref.prop}"`);
  }
  for (const key of ["invalidProp", "errorMessageProp"] as const) {
    const ref = form.validity?.[key];
    if (ref && !props.has(ref)) issue(`validity/${key}`, `references undeclared prop "${ref}"`);
  }
  if (!form.participates) {
    for (const key of ["name", "formProp", "required", "serialization"] as const) {
      if (form[key] !== undefined) issue(key, "native submission metadata requires participates: true");
    }
    return issues;
  }
  if (!form.name) issue("name", "native submission requires a declared name prop reference");
  if (!form.serialization) {
    issue("serialization", "native submission requires a serialization source");
    return issues;
  }
  const source = form.serialization.valueSource;
  const match = /^(prop|channel):([A-Za-z_$][\w$]*)$/.exec(source);
  if (match) {
    const names = match[1] === "prop" ? props : channels;
    if (!names.has(match[2]!)) issue("serialization/valueSource", `references undeclared ${match[1]} "${match[2]}"`);
  } else if (!source.startsWith("static:")) {
    issue("serialization/valueSource", "expected prop:<name>, channel:<name>, or static:<literal>");
  }
  // For an explicit DOM projection,
  // compare serialization with the successful control and channel type.
  const dom = Array.isArray(contract.anatomy) ? undefined : contract.anatomy?.dom;
  if (!dom || !form.name || !props.has(form.name.prop) || issues.length) return issues;
  const serialization = form.serialization;
  const mismatch = (key: keyof typeof serialization, expected: string) =>
    issue(`serialization/${key}`, `inconsistent with the submitted control, expected ${expected}`);
  if (serialization.valueType !== "string") mismatch("valueType", "a string per entry");
  const { control, error } = nativeFormCarrier(contract);
  if (error) {
    issue("name/prop", error);
    return issues;
  }
  const members = Object.values(contract.props ?? {}).flatMap(bucket => bucket?.members ?? []);
  const name = members.find(member => member.name === form.name!.prop);
  if (name?.propType && name.propType.kind !== "string") {
    issue("name/prop", "submission keys require a string prop");
  }
  if (control) {
    if (form.required && control.bindings?.required !== "prop:" + form.required.prop) {
      issue("required/prop", "native control must bind required to prop:" + form.required.prop);
    }
    const type = control.attrs?.type;
    const checkable = type === "checkbox" || type === "radio";
    const binding = control.bindings?.value;
    const expected = type === "radio" && contract.compositeControl
      ? "channel:" + contract.compositeControl.channel
      : typeof binding === "string" ? binding.replace(/^(channel:[\w$]+)\.value$/, "$1") : undefined;
    if (!expected || expected !== source) mismatch("valueSource", expected ?? "a bound control value");
    if (serialization.encoding !== undefined) mismatch("encoding", "the native control encoding");
    if (serialization.multiple) mismatch("multiple", "a single entry");
    if (checkable ? serialization.omitWhen !== "unchecked"
      : serialization.omitWhen !== undefined && serialization.omitWhen !== "never") {
      mismatch("omitWhen", checkable ? "unchecked" : "never");
    }
    return issues;
  }

  // An assembled field has no named native input. Its submission is computed
  // from a channel by buildFormSubmission and fsdsFormValues.
  const channelName = match?.[1] === "channel" ? match[2] : undefined;
  const channel = channelName ? contract.channels?.[channelName] : undefined;
  const owner = contract.compositeControl?.channel ?? contract.formControl?.channel;
  if (!channel || !channelName || (owner && channelName !== owner)) {
    mismatch("valueSource", owner ? "channel:" + owner : "a submission channel");
    return issues;
  }
  const arms = channel.valueType?.split("|").map(part => part.trim()) ?? [];
  const hasArray = arms.some(type => type.endsWith("[]"));
  const values = arms.filter(type => type !== "null" && type !== "undefined").map(type => type.replace(/\[\]$/, ""));
  const dates = values.length > 0 && values.every(type => type === "Date");
  if (!dates && (!values.length || !values.every(type => type === "string"))) {
    mismatch("valueSource", "a serializable string or date channel");
  }
  if ((serialization.encoding === "date") !== dates) mismatch("encoding", dates ? "date" : "an unencoded string");
  if (serialization.multiple && !hasArray) mismatch("valueSource", "a channel supporting multiple values");
  if (Boolean(serialization.multiple) !== hasArray) {
    mismatch("multiple", hasArray ? "one entry per selection" : "a single entry");
  }
  if (serialization.omitWhen === "unchecked" || serialization.omitWhen === "disabled" ||
      (dates && serialization.omitWhen !== "empty")) mismatch("omitWhen", dates ? "empty" : "empty or never");
  return issues;
}
