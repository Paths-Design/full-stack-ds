import type { ComponentContract, ContractDomNode } from "./contract.js";
import type { BindingExpression, ComponentIR, DomNodeIR } from "./ir.js";

export interface FormSubmissionIR {
  nameProp: string;
  value: Extract<BindingExpression, { kind: "channel" }>;
  disabledProp?: string;
  encoding: "string" | "date";
  omitEmpty: boolean;
}

/** Find native controls before consulting the declared key. Otherwise a
 * misspelled key could turn an existing field into an assembled submission. */
export function nativeFormCarrier(contract: ComponentContract): {
  control?: ContractDomNode;
  error?: string;
} {
  const dom = Array.isArray(contract.anatomy) ? undefined : contract.anatomy?.dom;
  const form = contract.form;
  if (!dom || !form?.participates || !form.name) return {};
  const controls: ContractDomNode[] = [];
  const visit = (node: ContractDomNode) => {
    if (["input", "select", "textarea"].includes(node.tag ?? "") &&
        (node.bindings?.name !== undefined || node.attrs?.name !== undefined ||
         node.bindings?.value !== undefined || node.bindings?.checked !== undefined)) {
      controls.push(node);
    }
    node.children?.forEach(visit);
  };
  visit(dom);
  if (controls.length > 1) return { error: "ambiguous native control declarations" };
  const control = controls[0];
  if (!control) return {};
  if (control.attrs?.name !== undefined || control.bindings?.name !== "prop:" + form.name.prop) {
    return { error: "native control must bind its name to prop:" + form.name.prop };
  }
  return { control };
}

export function buildFormSubmission(contract: ComponentContract, dom: DomNodeIR | undefined): FormSubmissionIR | undefined {
  const form = contract.form;
  if (!dom || !form?.participates || !form.name || !form.serialization) return undefined;
  const carrier = nativeFormCarrier(contract);
  if (carrier.error) throw new Error("form.name.prop: " + carrier.error);
  if (carrier.control) return undefined;
  const source = /^channel:(\w+)$/.exec(form.serialization.valueSource);
  if (!source) return undefined;
  const props = Object.values(contract.props ?? {}).flatMap(bucket => bucket?.members ?? []);
  return {
    nameProp: form.name.prop,
    value: { kind: "channel", channel: source[1]!, field: "value" },
    ...(props.some(p => p.name === "disabled") ? { disabledProp: "disabled" } : {}),
    encoding: form.serialization.encoding ?? "string",
    omitEmpty: form.serialization.omitWhen === "empty",
  };
}

export function isFormResetChannel(ir: ComponentIR, name: string): boolean {
  return (ir.behavior.form?.participates !== false && ir.formControl?.channel.name === name)
    || (ir.compositeControl?.nativeRadio === true && ir.compositeControl.channel.name === name)
    || ir.formSubmission?.value.channel === name;
}

/** Keep order and multiplicity independent for the two native selection states. */
const formOptionsSource = `
function fsdsFormOptions(live: string[], defaults: string[]) {
  const same = live.length === defaults.length && live.every((value, index) => value === defaults[index]);
  // Keep reset options at stable indices. Index-tracked renderers can
  // discard trailing edits after a native reset without losing selection.
  const options = defaults.map(value => ({ value, selected: same, defaultSelected: true }));
  if (!same) {
    for (const value of live) options.push({ value, selected: true, defaultSelected: false });
  }
  return options;
}

function fsdsObserveSubmission(
  carrier: HTMLSelectElement, reset: () => void, edit: { current?: unknown; revision?: number } | undefined = undefined,
) {
  let active = true;
  const watcher = watchFormReset(() => [carrier], event => {
    fsdsResetSubmission(event, carrier, () => active, reset, edit);
  });
  return () => {
    active = false;
    watcher.dispose();
  };
}

// The browser applies defaultSelected and defaultValue synchronously after
// reset dispatch. Preserve the live values in case a later listener cancels.
function fsdsResetSubmission(
  event: Event, carrier: HTMLSelectElement, active: () => boolean,
  commit: () => void, edit: { current?: unknown; revision?: number } | undefined = undefined,
) {
  const owner = carrier.form;
  if (!owner || owner !== event.target) return;
  const pending = edit?.current;
  const revision = edit?.revision;
  let initial = "";
  for (const option of Array.from(carrier.options)) {
    const live = option.selected;
    option.defaultSelected = option.dataset.fsdsDefault === "1";
    if (option.defaultSelected) initial = option.value;
    if (option.selected !== live) option.selected = live;
  }
  if (edit) {
    const cells = carrier.parentElement?.querySelectorAll("input");
    cells?.forEach((cell, index) => {
      const live = cell.value;
      cell.defaultValue = initial.charAt(index).trim();
      if (cell.value !== live) cell.value = live;
    });
  }
  const finish = () => {
    if (event.defaultPrevented || !active() || !carrier.isConnected || carrier.form !== owner) return;
    // Confirmation can consume the captured edit without making a request.
    // New partial requests still advance the revision even if both slots are empty.
    if (edit && (edit.revision !== revision || (edit.current !== undefined && edit.current !== pending))) return;
    if (edit) edit.current = undefined;
    commit();
  };
  queueMicrotask(() => {
    if (event.eventPhase === Event.NONE) finish();
    else setTimeout(finish, 0);
  });
}
`;

export function formSerializerSource(ir: ComponentIR, resettable = false): string {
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
}\n${resettable ? formOptionsSource : ""}` : "";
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
