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
  return issues;
}
